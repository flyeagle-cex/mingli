/**
 * 退款(§54-§62;Stage 8-E 强化 §12/§13)—— 生产可恢复生命周期:
 *   REFUND_REQUESTED → (provider) → REFUNDED / REFUND_PENDING / REFUND_FAILED / MANUAL_REVIEW。
 * 不变量:
 *   - admin-only(路由层 requireAdmin);actor/reason/amount/correlation 审计(§12.1);
 *   - 幂等:idempotency_key(默认 'refund:'+orderId)→ 重放返回既有结果;provider_refund_id 唯一映射(§12.2);
 *   - 部分退款:每订单多行;总额 <= 实收(订单行锁串行化 + 事务内 SUM,§13/§35);
 *   - 经济补偿:append REFUND 条目,旧 GRANT 不改不删(§12.4/E4/E5);余额不足 → MANUAL_REVIEW,绝不负余额(§12.5/E6);
 *   - 会员退款政策 → POLICY_CONTENT_REQUIRED / MANUAL_REVIEW,工程不做商业决定(§12.6);
 *   - crash 恢复(§12.3):recoverRefund 查询 provider → SUCCEEDED → 补偿恰好一次 → REFUNDED。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { getOrder } from './orders.js';
import { alipayProvider } from './alipay-provider.js';
import { PaymentProviderUnavailable } from './provider.js';
import type { RefundQueryResult } from './provider.js';
import { withTimeout } from './recovery.js';
import { recordAuditTx } from './audit.js';
import { createManualReviewTx, refreshManualReviewGauge } from './manual-reviews.js';
import { incrMetric, recordDuration } from './metrics.js';
import { paymentLog } from './log.js';
import { paymentOpsConfig } from './config.js';

export interface RefundOutcome {
  refundId: string;
  orderStatus: string;
  refundStatus: string;
  economicReversal: 'SUCCEEDED' | 'NOT_APPLICABLE' | 'MANUAL_REVIEW';
  providerRefund: 'SUCCEEDED' | 'BLOCKED_BY_EXTERNAL_CREDENTIAL' | 'NOT_ATTEMPTED';
}

function parseBenefit(raw: unknown): { credits: number; membershipDays: number; planId: string | null } {
  return (typeof raw === 'string' ? JSON.parse(raw) : raw) as { credits: number; membershipDays: number; planId: string | null };
}

/**
 * 退款请求(admin-only 由路由保证)。
 * 兼容 8-D 契约(orderId/adminUserId/reason);8-E 增加 amountMinor(部分退款)/idempotencyKey/correlationId。
 */
export async function requestRefund(opts: {
  orderId: string; adminUserId: string; reason: string;
  amountMinor?: number; idempotencyKey?: string; correlationId?: string | null;
}): Promise<RefundOutcome> {
  const driver = getSqlDriver();
  const t0 = Date.now();
  const order = await getOrder(opts.orderId);
  if (!order) throw new Error('订单不存在');
  const idemKey = opts.idempotencyKey ?? 'refund:' + order.id;
  // 幂等优先(§12.2):同 key 重放返回既有结果 —— 即使订单已进入退款状态(重放合法)
  const replayed = await driver.query('SELECT * FROM refunds WHERE idempotency_key=$1', [idemKey]);
  if (replayed.length > 0) {
    const r = replayed[0] as Record<string, unknown>;
    return {
      refundId: String(r.id), orderStatus: String(r.status), refundStatus: String(r.status),
      economicReversal: r.economic_reversal_status as RefundOutcome['economicReversal'],
      providerRefund: 'NOT_ATTEMPTED' as const,
    };
  }
  if (!['PAID', 'FULFILLED'].includes(order.status)) throw new Error('订单状态不可退款: ' + order.status);
  const amount = opts.amountMinor ?? order.amountMinor;
  if (!Number.isInteger(amount) || amount <= 0 || amount > order.amountMinor) throw new Error('退款金额非法:必须 0 < amount <= 实收金额');
  const corr = opts.correlationId ?? order.correlationId;

  const created = await driver.transaction(async (q): Promise<RefundOutcome> => {
    // 幂等(§12.2):同 key 重放 → 既有结果
    const existing = await q('SELECT * FROM refunds WHERE idempotency_key=$1', [idemKey]);
    if (existing.length > 0) {
      const r = existing[0] as Record<string, unknown>;
      return {
        refundId: String(r.id), orderStatus: String(r.status), refundStatus: String(r.status),
        economicReversal: r.economic_reversal_status as RefundOutcome['economicReversal'],
        providerRefund: 'NOT_ATTEMPTED' as const,
      };
    }
    // 订单行锁(§35):同订单所有退款串行;总额 <= 实收(§13)
    const locked = await q('SELECT amount_minor FROM payment_orders WHERE id=$1 FOR UPDATE', [order.id]);
    if (locked.length === 0) throw new Error('订单不存在');
    const sumRows = await q("SELECT coalesce(sum(amount_minor),0)::int AS s FROM refunds WHERE order_id=$1 AND status <> 'REFUND_FAILED'", [order.id]);
    const already = Number((sumRows[0] as Record<string, unknown>).s);
    if (already + amount > order.amountMinor) throw new Error('REFUND_EXCEEDS_CAPTURED:已退 ' + already + ' + ' + amount + ' > ' + order.amountMinor);

    const refundId = 'rf-' + randomUUID();
    const isFull = amount === order.amountMinor;
    const benefit = order.benefitSnapshot;
    let economicReversal: RefundOutcome['economicReversal'] = 'NOT_APPLICABLE';

    // 部分退款政策(§13/POLICY_CONTENT_REQUIRED):credit/membership 部分退款的经济处理 → MANUAL_REVIEW
    if (!isFull && (benefit.credits > 0 || benefit.membershipDays > 0)) {
      economicReversal = 'MANUAL_REVIEW';
      await createManualReviewTx(q, {
        kind: 'REFUND', orderId: order.id, refundId, reasonCode: 'PARTIAL_REFUND_POLICY',
        detail: '部分退款(amount=' + amount + ' < 实收 ' + order.amountMinor + ')经济处理需政策输入',
        correlationId: corr,
      });
    }

    if (benefit.credits > 0 && isFull) {
      // 可归属余额检查(§58):当前余额 >= 本笔 GRANT → 安全 reversal;否则 MANUAL_REVIEW(§57/§58)
      await q('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT (user_id) DO NOTHING', [order.userId]);
      const bal = await q('SELECT balance FROM credit_accounts WHERE user_id = $1 FOR UPDATE', [order.userId]);
      const balance = Number((bal[0] as Record<string, unknown>).balance);
      if (balance >= benefit.credits) {
        const newBalance = balance - benefit.credits;
        const entryId = 'led-' + randomUUID();
        await q(
          `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
           VALUES ($1,$2,'REFUND',$3,$4,$5,'payment_refund',$6,$7,$8)`,
          [entryId, order.userId, -benefit.credits, newBalance, '退款 ' + order.sku, order.id, 'refund:' + order.id, opts.adminUserId],
        );
        await q('UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1', [order.userId, newBalance]);
        economicReversal = 'SUCCEEDED';
      } else {
        economicReversal = 'MANUAL_REVIEW';
        await createManualReviewTx(q, {
          kind: 'REFUND', orderId: order.id, refundId, reasonCode: 'CREDIT_INSUFFICIENT',
          detail: '余额 ' + balance + ' < 本单授信 ' + benefit.credits + '(消费后余额不足以全额退还;绝不产生负余额)',
          correlationId: corr,
        });
      }
    }
    if (benefit.membershipDays > 0) {
      // 8-D 语义保留:活跃会员 → 撤销 + 人工审核;退款政策本身 POLICY_CONTENT_REQUIRED(§12.6)
      await q("UPDATE memberships SET status='EXPIRED' WHERE status='ACTIVE' AND ends_at <= now()");
      const active = await q("SELECT id FROM memberships WHERE user_id=$1 AND status='ACTIVE' AND ends_at > now() ORDER BY ends_at DESC LIMIT 1", [order.userId]);
      if (active.length > 0) {
        await q("UPDATE memberships SET status='REVOKED', revoked_reason=$2 WHERE id=$1", [String((active[0] as Record<string, unknown>).id), ('退款 ' + order.id).slice(0, 200)]);
        await recordAuditTx(q, {
          actorUserId: opts.adminUserId, actorType: 'admin', action: 'refund_revoke_membership', targetType: 'MEMBERSHIP',
          targetId: String((active[0] as Record<string, unknown>).id), beforeState: 'ACTIVE', afterState: 'REVOKED',
          reason: '退款 ' + order.id, correlationId: corr,
        });
      }
      if (economicReversal !== 'SUCCEEDED') economicReversal = 'MANUAL_REVIEW';
      await createManualReviewTx(q, {
        kind: 'REFUND', orderId: order.id, refundId, reasonCode: 'MEMBERSHIP_REFUND_POLICY',
        detail: '会员退款政策 POLICY_CONTENT_REQUIRED(已按 8-D 基线撤销活跃会员;复杂情况人工复核)',
        correlationId: corr,
      });
    }

    const status = economicReversal === 'MANUAL_REVIEW' ? 'MANUAL_REVIEW' : 'REFUND_REQUESTED';
    const econStatus = economicReversal === 'MANUAL_REVIEW' ? 'NOT_STARTED' : economicReversal;
    await q(
      `INSERT INTO refunds (id, order_id, user_id, admin_user_id, reason, amount_minor, status, economic_reversal_status, idempotency_key, correlation_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [refundId, order.id, order.userId, opts.adminUserId, opts.reason.slice(0, 200), amount, status, econStatus, idemKey, corr],
    );
    await q("UPDATE payment_orders SET status='REFUND_PENDING', updated_at=now() WHERE id=$1 AND status IN ('PAID','FULFILLED')", [order.id]);
    await recordAuditTx(q, {
      actorUserId: opts.adminUserId, actorType: 'admin', action: 'refund_requested', targetType: 'REFUND', targetId: refundId,
      beforeState: order.status, afterState: 'REFUND_PENDING', reason: opts.reason, correlationId: corr,
    });
    return { refundId, orderStatus: status, refundStatus: status, economicReversal, providerRefund: 'NOT_ATTEMPTED' as const };
  });

  await incrMetric('refunds_requested_total', 1);

  // Provider 真实退款(事务外:HTTP 调用不得持锁,§27/§35)
  if (created.refundStatus !== 'MANUAL_REVIEW') {
    try {
      await withTimeout(alipayProvider.createRefund(order.id, amount, opts.reason), paymentOpsConfig().providerTimeoutMs);
      await driver.transaction(async (q) => {
        await q("UPDATE refunds SET status='REFUNDED', provider_refund_id='provider-' || $1, updated_at=now() WHERE id=$1", [created.refundId]);
        await q("UPDATE payment_orders SET status='REFUNDED', refunded_at=now(), updated_at=now() WHERE id=$1 AND status IN ('PAID','FULFILLED','REFUND_PENDING')", [order.id]);
        await recordAuditTx(q, {
          actorUserId: opts.adminUserId, actorType: 'admin', action: 'refund_provider_succeeded', targetType: 'REFUND', targetId: created.refundId,
          beforeState: 'REFUND_REQUESTED', afterState: 'REFUNDED', reason: 'provider 退款成功', correlationId: corr,
        });
      });
      await incrMetric('refunds_succeeded_total', 1);
      await recordDuration('refund', Date.now() - t0);
      return { ...created, orderStatus: 'REFUNDED', refundStatus: 'REFUNDED', providerRefund: 'SUCCEEDED' as const };
    } catch {
      // 凭证缺失/超时/网关故障 → 保持可恢复状态(§28:不可用 ≠ 失败)
      await driver.query("UPDATE refunds SET status='REFUND_PENDING', updated_at=now() WHERE id=$1 AND status='REFUND_REQUESTED'", [created.refundId]);
      paymentLog('refund_provider_unavailable', { refundId: created.refundId, orderId: order.id, correlationId: corr });
      await recordDuration('refund', Date.now() - t0);
      return { ...created, refundStatus: 'REFUND_PENDING', providerRefund: 'BLOCKED_BY_EXTERNAL_CREDENTIAL' as const };
    }
  }
  await refreshManualReviewGauge();
  await recordDuration('refund', Date.now() - t0);
  return created;
}

/** 查询 provider 退款状态(§12.3;强制超时;不可用 → UNKNOWN 由调用方保留状态) */
export async function queryRefundStatus(outTradeNo: string): Promise<RefundQueryResult> {
  try {
    return await withTimeout(alipayProvider.queryRefund(outTradeNo), paymentOpsConfig().providerTimeoutMs);
  } catch (e) {
    if (e instanceof PaymentProviderUnavailable) return { status: 'UNKNOWN', providerRefundId: null };
    paymentLog('refund_query_failed', { orderId: outTradeNo, error: (e as Error).message });
    return { status: 'UNKNOWN', providerRefundId: null };
  }
}

export type RefundRecoveryOutcome = 'NOOP_REFUNDED' | 'NOOP_TERMINAL' | 'SUCCEEDED' | 'FAILED' | 'MANUAL_REVIEW' | 'PROVIDER_UNAVAILABLE' | 'PROVIDER_PROCESSING' | 'ERROR';

/**
 * 退款恢复(§12.3):provider 已退款但本地未落状态 → 查询 → SUCCEEDED → 补偿恰好一次 → REFUNDED。
 * 补偿幂等:economic_reversal_status='NOT_STARTED' 才执行;ledger idempotency_key='refund:'+refundId。
 */
export async function recoverRefund(refundId: string, opts: {
  providerResultOverride?: RefundQueryResult | null;
} = {}): Promise<{ outcome: RefundRecoveryOutcome; detail: string }> {
  const driver = getSqlDriver();
  const rows = await driver.query('SELECT * FROM refunds WHERE id=$1', [refundId]);
  if (rows.length === 0) return { outcome: 'ERROR', detail: 'REFUND_NOT_FOUND' };
  const refund = rows[0] as Record<string, unknown>;
  const status = String(refund.status);
  if (status === 'REFUNDED') return { outcome: 'NOOP_REFUNDED', detail: '已退款,幂等 no-op' };
  if (status === 'MANUAL_REVIEW' || status === 'REFUND_FAILED') return { outcome: 'NOOP_TERMINAL', detail: '终态不恢复:' + status };

  const qr = opts.providerResultOverride ?? await queryRefundStatus(String(refund.order_id));
  if (qr.status === 'UNKNOWN') return { outcome: 'PROVIDER_UNAVAILABLE', detail: 'provider 退款查询不可用,状态保留(不等于失败)' };
  if (qr.status === 'PROCESSING') return { outcome: 'PROVIDER_PROCESSING', detail: 'provider 退款处理中,保留' };
  if (qr.status === 'FAILED') {
    await driver.transaction(async (q) => {
      await q("UPDATE refunds SET status='REFUND_FAILED', updated_at=now() WHERE id=$1 AND status IN ('REFUND_REQUESTED','REFUND_PENDING')", [refundId]);
      await recordAuditTx(q, { actorUserId: null, actorType: 'system', action: 'refund_recovery_failed', targetType: 'REFUND', targetId: refundId, beforeState: status, afterState: 'REFUND_FAILED', reason: 'provider 退款失败', correlationId: refund.correlation_id === null ? null : String(refund.correlation_id) });
    });
    await incrMetric('refunds_failed_total', 1);
    return { outcome: 'FAILED', detail: 'provider 退款失败 → REFUND_FAILED' };
  }
  // SUCCEEDED → 事务内:补偿恰好一次 → REFUNDED
  const result = await driver.transaction(async (q): Promise<{ outcome: RefundRecoveryOutcome; detail: string }> => {
    const locked = await q('SELECT * FROM refunds WHERE id=$1 FOR UPDATE', [refundId]);
    if (locked.length === 0) return { outcome: 'ERROR', detail: 'REFUND_NOT_FOUND' };
    const r = locked[0] as Record<string, unknown>;
    const st = String(r.status);
    if (st === 'REFUNDED') return { outcome: 'NOOP_REFUNDED', detail: '并发已退款' };
    if (st === 'MANUAL_REVIEW' || st === 'REFUND_FAILED') return { outcome: 'NOOP_TERMINAL', detail: '终态:' + st };
    if (String(r.economic_reversal_status) === 'NOT_STARTED') {
      const orderRows = await q('SELECT * FROM payment_orders WHERE id=$1', [r.order_id]);
      if (orderRows.length > 0) {
        const o = orderRows[0] as Record<string, unknown>;
        const benefit = parseBenefit(o.benefit_snapshot);
        const amountMinor = Number(r.amount_minor);
        if (benefit.credits > 0 && amountMinor === Number(o.amount_minor)) {
          await q('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT (user_id) DO NOTHING', [o.user_id]);
          const bal = await q('SELECT balance FROM credit_accounts WHERE user_id=$1 FOR UPDATE', [o.user_id]);
          const balance = Number((bal[0] as Record<string, unknown>).balance);
          if (balance >= benefit.credits) {
            const newBalance = balance - benefit.credits;
            await q(
              `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
               VALUES ($1,$2,'REFUND',$3,$4,$5,'payment_refund',$6,$7,NULL)`,
              ['led-' + randomUUID(), o.user_id, -benefit.credits, newBalance, '退款恢复 ' + o.sku, o.id, 'refund:' + refundId],
            );
            await q('UPDATE credit_accounts SET balance=$2, updated_at=now() WHERE user_id=$1', [o.user_id, newBalance]);
            await q("UPDATE refunds SET economic_reversal_status='SUCCEEDED' WHERE id=$1", [refundId]);
          } else {
            await createManualReviewTx(q, {
              kind: 'REFUND', orderId: String(r.order_id), refundId, reasonCode: 'CREDIT_INSUFFICIENT',
              detail: '退款恢复时余额不足(消费后),绝不产生负余额', correlationId: r.correlation_id === null ? null : String(r.correlation_id),
            });
            await q("UPDATE refunds SET status='MANUAL_REVIEW', updated_at=now() WHERE id=$1", [refundId]);
            return { outcome: 'MANUAL_REVIEW', detail: '余额不足 → MANUAL_REVIEW' };
          }
        }
      }
    }
    await q("UPDATE refunds SET status='REFUNDED', provider_refund_id=COALESCE(provider_refund_id, $2), updated_at=now() WHERE id=$1", [refundId, qr.providerRefundId]);
    await q("UPDATE payment_orders SET status='REFUNDED', refunded_at=now(), updated_at=now() WHERE id=$1 AND status IN ('PAID','FULFILLED','REFUND_PENDING')", [r.order_id]);
    await recordAuditTx(q, {
      actorUserId: null, actorType: 'system', action: 'refund_recovered_succeeded', targetType: 'REFUND', targetId: refundId,
      beforeState: st, afterState: 'REFUNDED', reason: 'provider 退款成功恢复;经济补偿恰好一次', correlationId: r.correlation_id === null ? null : String(r.correlation_id),
    });
    return { outcome: 'SUCCEEDED', detail: '恢复 REFUNDED + 补偿一次' };
  });
  if (result.outcome === 'SUCCEEDED') await incrMetric('refunds_succeeded_total', 1);
  if (result.outcome === 'MANUAL_REVIEW') await refreshManualReviewGauge();
  return result;
}

export async function listRefunds(limit = 50): Promise<Array<Record<string, unknown>>> {
  const rows = await getSqlDriver().query('SELECT * FROM refunds ORDER BY created_at DESC LIMIT $1', [limit]);
  return rows.map((r) => r as Record<string, unknown>);
}

export async function refundCounts(): Promise<Record<string, number>> {
  const rows = await getSqlDriver().query('SELECT status, count(*)::int n FROM refunds GROUP BY status');
  const out: Record<string, number> = {};
  for (const r of rows as Array<Record<string, unknown>>) out[String(r.status)] = Number(r.n);
  return out;
}
