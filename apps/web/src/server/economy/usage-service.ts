/**
 * UsageReservationService(§23-§27/§38-§48)—— 使用保留协议 + 状态机。
 * 协议:CHECK ENTITLEMENT → RESERVE(quota 或 credit 同事务)→ 调用既有 AI 管线 → CONFIRM / RELEASE(补偿退款)。
 * 幂等(§39/§40):(user_id, idempotency_key) UNIQUE;重放返回既有状态,绝不二次扣费。
 * 消费顺序(§26):周期免费额度优先 → 不足再扣 credits(一次调用一个 unit,§27)。
 * 状态机(§24):RESERVED → CONFIRMED;RESERVED → RELEASED;RESERVED → FAILED。无回跳。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { EconomyError, utcDayStart } from './types.js';
import type { EconomyIdentity, UsageProduct, UsageCapture, ReserveResult } from './types.js';
import { getPricing } from './pricing.js';
import { debitCreditsTx, refundCreditsTx, ensureAccountTxLocal } from './credit-service-tx.js';

export interface UsageRecord {
  id: string;
  userId: string;
  product: UsageProduct;
  method: string;
  readingId: string | null;
  requestId: string;
  idempotencyKey: string;
  status: string;
  quotaUsed: number;
  creditsReserved: number;
  creditsCharged: number;
  pricingVersion: number;
  planId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costStatus: string;
  costMicrounits: number;
  reservedAt: string;
  confirmedAt: string | null;
  releasedAt: string | null;
  failedAt: string | null;
  failureCode: string;
}

/** 计划定义读取(集中;不散落 route,§10) */
export async function getPlanDefinition(planId: string): Promise<{ planName: string; readingDailyQuota: number; chatDailyQuota: number; readingPriceCredits: number; chatPriceCredits: number; allowCreditUsage: boolean } | null> {
  const rows = await getSqlDriver().query('SELECT * FROM plans WHERE id = $1 AND active', [planId]);
  if (rows.length === 0) return null;
  const r = rows[0] as Record<string, unknown>;
  return {
    planName: String(r.name),
    readingDailyQuota: Number(r.reading_daily_quota),
    chatDailyQuota: Number(r.chat_daily_quota),
    readingPriceCredits: Number(r.reading_price_credits),
    chatPriceCredits: Number(r.chat_price_credits),
    allowCreditUsage: Boolean(r.allow_credit_usage),
  };
}

/** 注册时分配默认 FREE 计划(§91;role ≠ plan)。幂等。 */
export async function assignDefaultPlan(userId: string): Promise<void> {
  await getSqlDriver().query("INSERT INTO user_plans (user_id, plan_id, granted_by, reason) VALUES ($1, 'FREE', 'system', 'registration') ON CONFLICT (user_id) DO NOTHING", [userId]);
}

export async function getPlanOfUser(userId: string): Promise<string> {
  // Stage 8-D(§50/§51):活跃会员推导计划(now >= ends_at 即失效,不依赖定时任务);role ≠ plan 保持
  const { getActiveMembership } = await import('../payments/memberships.js');
  const membership = await getActiveMembership(userId);
  if (membership) return membership.planId;
  const rows = await getSqlDriver().query('SELECT plan_id FROM user_plans WHERE user_id = $1', [userId]);
  return rows.length === 0 ? 'FREE' : String((rows[0] as Record<string, unknown>).plan_id);
}

/** 匿名 identity:plan=FREE,无钱包(§54) */
export function anonymousIdentity(anonId: string): EconomyIdentity {
  return { userId: 'anon:' + anonId, anon: true };
}

async function todayQuotaUsedTx(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, userId: string, product: UsageProduct): Promise<number> {
  const dayStart = utcDayStart().toISOString();
  const rows = await q(
    "SELECT count(*)::int AS n FROM usage_records WHERE user_id = $1 AND product = $2 AND quota_used = 1 AND status NOT IN ('RELEASED','FAILED') AND reserved_at >= $3",
    [userId, product, dayStart],
  );
  return Number((rows[0] as Record<string, unknown>).n);
}

/**
 * 保留一次高成本调用(interpret/chat 前调用)。
 * - 幂等重放:同 (user_id, idempotency_key) → 返回既有记录(replay=true),不产生新扣费;
 * - quota 承担:usage_records.quota_used=1,无 ledger;
 * - credits 承担:同事务 debit + ledger(USAGE) + 余额更新;
 * - 拒绝:INSUFFICIENT_QUOTA / INSUFFICIENT_CREDITS。
 */
export async function reserveUsage(opts: {
  identity: EconomyIdentity;
  product: UsageProduct;
  method: string;
  readingId?: string;
  requestId: string;
  idempotencyKey: string;
}): Promise<ReserveResult> {
  const driver = getSqlDriver();
  const planId = opts.identity.anon ? 'FREE' : await getPlanOfUser(opts.identity.userId);
  const plan = await getPlanDefinition(planId);
  if (!plan) throw new EconomyError('INSUFFICIENT_QUOTA', '计划不可用');
  const pricing = await getPricing(opts.product);
  const price = opts.product === 'READING_STANDARD' ? plan.readingPriceCredits : plan.chatPriceCredits;
  const dailyQuotaBase = opts.product === 'READING_STANDARD' ? plan.readingDailyQuota : plan.chatDailyQuota;
  // test 环境 FREE/MEMBER 额度 ×100(回归链密集请求;与限流 test 缩放同理,§8-B.16);自定义计划(如 TINY)不受影响 ——
  // verify-stage8c 的额度边界测试使用真实数字的自定义计划。
  const { runtimeNodeEnv } = await import('../env.js');
  const dailyQuota = runtimeNodeEnv() === 'test' && (planId === 'FREE' || planId === 'MEMBER') ? dailyQuotaBase * 100 : dailyQuotaBase;
  const usageId = 'usage-' + randomUUID();
  try {
    return await driver.transaction(async (q) => {
      // 幂等:已存在则重放(§40)
      const existing = await q('SELECT * FROM usage_records WHERE user_id = $1 AND idempotency_key = $2', [opts.identity.userId, opts.idempotencyKey]);
      if (existing.length > 0) {
        return { ...toReserveResult(existing[0] as Record<string, unknown>), usageId: String((existing[0] as Record<string, unknown>).id), replay: true };
      }
      const quotaUsed = await todayQuotaUsedTx(q, opts.identity.userId, opts.product);
      let quotaTake = 0;
      let creditsReserved = 0;
      if (quotaUsed < dailyQuota) {
        quotaTake = 1;
      } else if (!opts.identity.anon && plan.allowCreditUsage) {
        await ensureAccountTxLocal(q, opts.identity.userId);
        await debitCreditsTx(q, { userId: opts.identity.userId, amount: price, referenceId: usageId, reason: opts.product + ':' + opts.idempotencyKey });
        creditsReserved = price;
      } else if (opts.identity.anon) {
        throw new EconomyError('INSUFFICIENT_QUOTA', '今日免费额度已用完');
      } else {
        throw new EconomyError('INSUFFICIENT_QUOTA', '免费额度已用完;当前计划不支持使用 Credits');
      }
      await q(
        `INSERT INTO usage_records (id, user_id, product, method, reading_id, request_id, idempotency_key, status, quota_used, credits_reserved, pricing_version, plan_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'RESERVED',$8,$9,$10,$11)`,
        [usageId, opts.identity.userId, opts.product, opts.method, opts.readingId ?? null, opts.requestId, opts.idempotencyKey, quotaTake, creditsReserved, pricing.version, planId],
      );
      return { usageId, status: 'RESERVED' as const, quotaUsed: quotaTake, creditsReserved, planId, pricingVersion: pricing.version, replay: false };
    });
  } catch (e) {
    if (e instanceof EconomyError) throw e;
    if ((e as Error).message === 'INSUFFICIENT_CREDITS') throw new EconomyError('INSUFFICIENT_CREDITS', 'Credits 不足');
    throw e;
  }
}

/** 成功确认(§24):仅 RESERVED → CONFIRMED;写入 model/token/成本(§32/§33)。 */
export async function confirmUsage(usageId: string, capture: UsageCapture): Promise<UsageRecord> {
  const rows = await getSqlDriver().query(
    `UPDATE usage_records SET status='CONFIRMED', confirmed_at=now(), model=$2, input_tokens=$3, output_tokens=$4, cost_status=$5, cost_microunits=$6
     WHERE id=$1 AND status='RESERVED' RETURNING *`,
    [usageId, capture.model, capture.inputTokens, capture.outputTokens, capture.costStatus, capture.costMicrounits],
  );
  if (rows.length === 0) {
    const cur = await getUsage(usageId);
    if (!cur) throw new EconomyError('USAGE_NOT_FOUND', 'usage 不存在');
    if (cur.status === 'CONFIRMED') throw new EconomyError('USAGE_ALREADY_COMPLETED', '该次使用已完成');
    throw new EconomyError('USAGE_IN_PROGRESS', '该次使用状态异常');
  }
  return rowToUsage(rows[0] as Record<string, unknown>);
}

/** 失败释放(§45/§46):仅 RESERVED → RELEASED;credits 补偿退款(同事务,§20)。 */
export async function releaseUsage(usageId: string, failureCode: string): Promise<UsageRecord> {
  const driver = getSqlDriver();
  return driver.transaction(async (q) => {
    const locked = await q('SELECT * FROM usage_records WHERE id = $1 FOR UPDATE', [usageId]);
    if (locked.length === 0) throw new EconomyError('USAGE_NOT_FOUND', 'usage 不存在');
    const rec = locked[0] as Record<string, unknown>;
    if (String(rec.status) !== 'RESERVED') return rowToUsage(rec);
    const reserved = Number(rec.credits_reserved);
    if (reserved > 0) {
      await refundCreditsTx(q, { userId: String(rec.user_id), amount: reserved, referenceId: usageId, reason: 'release:' + failureCode });
    }
    const rows = await q(
      "UPDATE usage_records SET status='RELEASED', released_at=now(), failure_code=$2 WHERE id=$1 AND status='RESERVED' RETURNING *",
      [usageId, failureCode.slice(0, 200)],
    );
    return rowToUsage(rows[0] as Record<string, unknown>);
  });
}

export async function getUsage(usageId: string): Promise<UsageRecord | null> {
  const rows = await getSqlDriver().query('SELECT * FROM usage_records WHERE id = $1', [usageId]);
  return rows.length === 0 ? null : rowToUsage(rows[0] as Record<string, unknown>);
}

export async function listUsage(userId: string, limit = 50): Promise<UsageRecord[]> {
  const rows = await getSqlDriver().query('SELECT * FROM usage_records WHERE user_id = $1 ORDER BY reserved_at DESC LIMIT $2', [userId, limit]);
  return rows.map((r) => rowToUsage(r as Record<string, unknown>));
}

export async function usageSummaryToday(): Promise<{ reading: number; chat: number; refunds: number; failed: number }> {
  const dayStart = utcDayStart().toISOString();
  const rows = await getSqlDriver().query(
    `SELECT count(*) FILTER (WHERE product='READING_STANDARD' AND status='CONFIRMED')::int AS reading,
            count(*) FILTER (WHERE product='CHAT_FOLLOWUP' AND status='CONFIRMED')::int AS chat,
            count(*) FILTER (WHERE status='RELEASED' AND credits_reserved>0)::int AS refunds,
            count(*) FILTER (WHERE status IN ('RELEASED','FAILED'))::int AS failed
     FROM usage_records WHERE reserved_at >= $1`,
    [dayStart],
  );
  const r = rows[0] as Record<string, unknown>;
  return { reading: Number(r.reading), chat: Number(r.chat), refunds: Number(r.refunds), failed: Number(r.failed) };
}

export async function costSummaryToday(): Promise<{ calls: number; inputTokens: number; outputTokens: number; costMicrounits: number }> {
  const dayStart = utcDayStart().toISOString();
  const rows = await getSqlDriver().query(
    "SELECT count(*)::int AS calls, coalesce(sum(input_tokens),0)::bigint AS in_tok, coalesce(sum(output_tokens),0)::bigint AS out_tok, coalesce(sum(cost_microunits),0)::bigint AS cost FROM usage_records WHERE reserved_at >= $1 AND status='CONFIRMED'",
    [dayStart],
  );
  const r = rows[0] as Record<string, unknown>;
  return { calls: Number(r.calls), inputTokens: Number(r.in_tok), outputTokens: Number(r.out_tok), costMicrounits: Number(r.cost) };
}

function toReserveResult(r: Record<string, unknown>): Omit<ReserveResult, 'usageId' | 'replay'> {
  return { status: r.status as ReserveResult['status'], quotaUsed: Number(r.quota_used), creditsReserved: Number(r.credits_reserved), planId: String(r.plan_id), pricingVersion: Number(r.pricing_version) };
}

function rowToUsage(r: Record<string, unknown>): UsageRecord {
  return {
    id: String(r.id), userId: String(r.user_id), product: r.product as UsageProduct, method: String(r.method),
    readingId: r.reading_id === null ? null : String(r.reading_id), requestId: String(r.request_id),
    idempotencyKey: String(r.idempotency_key), status: String(r.status), quotaUsed: Number(r.quota_used),
    creditsReserved: Number(r.credits_reserved), creditsCharged: Number(r.credits_charged),
    pricingVersion: Number(r.pricing_version), planId: String(r.plan_id), model: String(r.model),
    inputTokens: Number(r.input_tokens), outputTokens: Number(r.output_tokens), costStatus: String(r.cost_status),
    costMicrounits: Number(r.cost_microunits), reservedAt: String(r.reserved_at),
    confirmedAt: r.confirmed_at === null ? null : String(r.confirmed_at), releasedAt: r.released_at === null ? null : String(r.released_at),
    failedAt: r.failed_at === null ? null : String(r.failed_at), failureCode: String(r.failure_code),
  };
}
