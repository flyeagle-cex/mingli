/**
 * PaymentRecoveryService(§7/§8/§9)—— 统一恢复入口:lost webhook / crash 后履约 / 并发 worker 安全。
 * 并发安全(§8):订单行 FOR UPDATE + 履约三层幂等 + 会员 advisory lock;20 并发 → 1 履约 + 19 no-op。
 * 关键行为(§7 Case D/§28):provider 不可用 ≠ 支付失败 —— 保留本地状态 + 记录 operational issue。
 * 测试注入口(§38):providerResultOverride 仅由 admin 路由在 PAYMENT_TEST_HARNESS=1 且 sandbox 下注入;
 * 生产代码路径绝不使用 override(真实 adapter 为准)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { alipayProvider } from './alipay-provider.js';
import { PaymentProviderUnavailable } from './provider.js';
import { fulfillOrder, FulfillmentConflictError } from './fulfillment.js';
import { markFailed } from './orders.js';
import { createManualReviewTx, refreshManualReviewGauge } from './manual-reviews.js';
import type { ManualReviewReason } from './manual-reviews.js';
import { recordAudit, recordAuditTx } from './audit.js';
import { paymentOpsConfig } from './config.js';
import { incrMetric, recordDuration } from './metrics.js';
import { paymentLog } from './log.js';

export type ProviderQueryStatus = 'SUCCESS' | 'FAILED' | 'CLOSED' | 'PENDING' | 'UNKNOWN' | 'UNAVAILABLE';

export interface ProviderQueryResult {
  status: ProviderQueryStatus;
  providerPaymentId: string | null;
  amountMinor: number | null;
  currency: string | null;
}

export type RecoveryTrigger = 'WEBHOOK_RETRY' | 'STALE_JOB' | 'RECONCILE' | 'MANUAL' | 'ADMIN';

export type RecoveryOutcome =
  | 'NOOP_ALREADY_FULFILLED' | 'NOOP_TERMINAL' | 'FULFILLED' | 'MANUAL_REVIEW'
  | 'PROVIDER_UNAVAILABLE' | 'PROVIDER_PENDING' | 'PAYMENT_FAILED' | 'ERROR';

export interface RecoveryResult { outcome: RecoveryOutcome; detail: string; }

type TxQ = (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('PROVIDER_TIMEOUT_' + ms + 'ms')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/** 查询 provider 交易状态(§27:强制超时;凭证缺失/超时/网关故障 → UNAVAILABLE,绝不推定为失败) */
export async function queryProviderStatus(outTradeNo: string): Promise<ProviderQueryResult> {
  const cfg = paymentOpsConfig();
  const t0 = Date.now();
  try {
    const res = await withTimeout(alipayProvider.queryPayment(outTradeNo), cfg.providerTimeoutMs);
    await recordDuration('provider_query', Date.now() - t0);
    const st = String(res.status);
    let status: ProviderQueryStatus = 'UNKNOWN';
    if (st === 'TRADE_SUCCESS' || st === 'TRADE_FINISHED' || st === 'SUCCESS') status = 'SUCCESS';
    else if (st === 'TRADE_CLOSED' || st === 'CLOSED') status = 'CLOSED';
    else if (st === 'TRADE_PAY_FAILED' || st === 'PAY_FAILED' || st === 'FAILED') status = 'FAILED';
    else if (st === 'WAIT_BUYER_PAY' || st === 'PENDING' || st === 'PROCESSING') status = 'PENDING';
    return { status, providerPaymentId: res.providerPaymentId, amountMinor: res.amountMinor, currency: 'CNY' };
  } catch (e) {
    await recordDuration('provider_query', Date.now() - t0);
    if (e instanceof PaymentProviderUnavailable) {
      return { status: 'UNAVAILABLE', providerPaymentId: null, amountMinor: null, currency: null };
    }
    paymentLog('provider_query_failed', { orderId: outTradeNo, error: (e as Error).message });
    return { status: 'UNAVAILABLE', providerPaymentId: null, amountMinor: null, currency: null };
  }
}

async function insertAttempt(q: TxQ | null, fields: {
  orderId: string; trigger: RecoveryTrigger; providerResult: string; outcome: RecoveryOutcome; detail: string; correlationId: string | null;
}): Promise<void> {
  const sql = 'INSERT INTO payment_recovery_attempts (id, order_id, trigger, provider_result, outcome, detail, correlation_id) VALUES ($1,$2,$3,$4,$5,$6,$7)';
  const params = ['ra-' + randomUUID(), fields.orderId, fields.trigger, fields.providerResult.slice(0, 40), fields.outcome, fields.detail.slice(0, 300), fields.correlationId];
  if (q) await q(sql, params);
  else await getSqlDriver().query(sql, params);
}

/** 转入订单级 MANUAL_REVIEW(§7 Case E/F/G:绝不自行履约) */
async function toOrderManualReview(orderId: string, reasonCode: ManualReviewReason, detail: string, correlationId: string | null): Promise<void> {
  const driver = getSqlDriver();
  await driver.transaction(async (q) => {
    const locked = await q('SELECT status FROM payment_orders WHERE id=$1 FOR UPDATE', [orderId]);
    if (locked.length === 0) return;
    const before = String((locked[0] as Record<string, unknown>).status);
    await q("UPDATE payment_orders SET status='MANUAL_REVIEW', updated_at=now() WHERE id=$1 AND status IN ('CREATED','PENDING_PAYMENT','PAID','FULFILLING')", [orderId]);
    await createManualReviewTx(q, { kind: 'ORDER', orderId, refundId: null, reasonCode, detail, correlationId });
    await recordAuditTx(q, {
      actorUserId: null, actorType: 'system', action: 'recovery_to_manual_review', targetType: 'ORDER',
      targetId: orderId, beforeState: before, afterState: 'MANUAL_REVIEW', reason: reasonCode + ':' + detail, correlationId,
    });
  });
  await refreshManualReviewGauge();
}

/**
 * 恢复单个订单(§7)。
 * FULFILLED/终态 → NOOP;PAID/FULFILLING → 直接续履约(Case B/C;本地 PAID 即 provider 已确认);
 * CREATED/PENDING_PAYMENT → provider 查询(Case A/D/E/F/G)。
 */
export async function recoverOrder(orderId: string, opts: {
  trigger: RecoveryTrigger;
  correlationId?: string | null;
  providerResultOverride?: ProviderQueryResult | null;
}): Promise<RecoveryResult> {
  const driver = getSqlDriver();
  await incrMetric('payment_recovery_attempt_total', 1);
  const attempt = async (q: TxQ | null, providerResult: string, outcome: RecoveryOutcome, detail: string): Promise<RecoveryResult> => {
    await insertAttempt(q, { orderId, trigger: opts.trigger, providerResult, outcome, detail, correlationId: opts.correlationId ?? null });
    return { outcome, detail };
  };

  const quick = await driver.query('SELECT status, correlation_id FROM payment_orders WHERE id=$1', [orderId]);
  if (quick.length === 0) return attempt(null, '', 'NOOP_TERMINAL', 'ORDER_NOT_FOUND');
  const status = String((quick[0] as Record<string, unknown>).status);
  const corr = opts.correlationId ?? ((quick[0] as Record<string, unknown>).correlation_id === null ? null : String((quick[0] as Record<string, unknown>).correlation_id));

  if (status === 'FULFILLED') {
    return attempt(null, '', 'NOOP_ALREADY_FULFILLED', '已履约,幂等 no-op(Case D:保留已知本地状态)');
  }
  if (['REFUNDED', 'REFUND_PENDING', 'CANCELLED', 'EXPIRED', 'FAILED', 'MANUAL_REVIEW'].includes(status)) {
    return attempt(null, '', 'NOOP_TERMINAL', '终态不恢复:' + status);
  }

  if (status === 'PAID' || status === 'FULFILLING') {
    // Case B/C:webhook 已 PAID 或履约中断 → 续履约;三层幂等保证恰好一次
    try {
      const ok = await fulfillOrder(orderId);
      if (ok) {
        await incrMetric('payment_recovery_success_total', 1);
        await recordAudit({ actorUserId: null, actorType: 'system', action: 'recovery_fulfilled', targetType: 'ORDER', targetId: orderId, beforeState: status, afterState: 'FULFILLED', reason: 'recovery 续履约成功(trigger ' + opts.trigger + ')', correlationId: corr });
        paymentLog('recovery_fulfilled', { orderId, trigger: opts.trigger, correlationId: corr });
        return attempt(null, '', 'FULFILLED', '续履约成功');
      }
      return attempt(null, '', 'ERROR', 'FULFILLMENT_RETURNED_FALSE');
    } catch (e) {
      if (e instanceof FulfillmentConflictError) {
        await toOrderManualReview(orderId, 'ECONOMIC_CONFLICT', (e as Error).message, corr);
        return attempt(null, '', 'MANUAL_REVIEW', '经济冲突,转人工');
      }
      return attempt(null, '', 'ERROR', 'FULFILLMENT_ERROR:' + (e as Error).message.slice(0, 120));
    }
  }

  // CREATED / PENDING_PAYMENT:provider 查询(§9;provider unavailable 不改状态,§28)
  const qr = opts.providerResultOverride ?? await queryProviderStatus(orderId);
  if (qr.status === 'UNAVAILABLE') {
    return attempt(null, 'UNAVAILABLE', 'PROVIDER_UNAVAILABLE', 'provider 不可用,订单状态保留(不等于支付失败)');
  }
  if (qr.status === 'PENDING' || qr.status === 'UNKNOWN') {
    return attempt(null, qr.status, 'PROVIDER_PENDING', 'provider 侧仍在途,保留并记录');
  }
  if (qr.status === 'FAILED' || qr.status === 'CLOSED') {
    await markFailed(orderId, 'PROVIDER_' + qr.status);
    await recordAudit({ actorUserId: null, actorType: 'system', action: 'recovery_provider_terminal', targetType: 'ORDER', targetId: orderId, beforeState: status, afterState: 'FAILED', reason: 'provider ' + qr.status, correlationId: corr });
    return attempt(null, qr.status, 'PAYMENT_FAILED', 'provider 终态 ' + qr.status);
  }

  // SUCCESS:事务内校验矩阵 → PAID(短事务提交后,由 fulfillOrder 单独事务履约)
  const txnResult = await driver.transaction(async (q) => {
    const locked = await q('SELECT * FROM payment_orders WHERE id=$1 FOR UPDATE', [orderId]);
    if (locked.length === 0) return { outcome: 'NOOP_TERMINAL' as const, detail: 'ORDER_NOT_FOUND' };
    const order = locked[0] as Record<string, unknown>;
    const st = String(order.status);
    if (st === 'FULFILLED') return { outcome: 'NOOP_ALREADY_FULFILLED' as const, detail: '并发已完成' };
    if (st !== 'CREATED' && st !== 'PENDING_PAYMENT') return { outcome: 'NOOP_TERMINAL' as const, detail: '并发状态已变化:' + st };
    // Case E:金额不符 → 不履约,MANUAL_REVIEW
    if (qr.amountMinor !== null && qr.amountMinor !== Number(order.amount_minor)) {
      await createManualReviewTx(q, { kind: 'ORDER', orderId, refundId: null, reasonCode: 'AMOUNT_MISMATCH', detail: 'provider ' + qr.amountMinor + ' vs order ' + order.amount_minor, correlationId: corr });
      await q("UPDATE payment_orders SET status='MANUAL_REVIEW', updated_at=now() WHERE id=$1", [orderId]);
      await recordAuditTx(q, { actorUserId: null, actorType: 'system', action: 'recovery_amount_mismatch', targetType: 'ORDER', targetId: orderId, beforeState: st, afterState: 'MANUAL_REVIEW', reason: 'AMOUNT_MISMATCH', correlationId: corr });
      return { outcome: 'MANUAL_REVIEW' as const, detail: 'AMOUNT_MISMATCH' };
    }
    // Case F:币种不符
    if (qr.currency !== null && qr.currency !== String(order.currency)) {
      await createManualReviewTx(q, { kind: 'ORDER', orderId, refundId: null, reasonCode: 'CURRENCY_MISMATCH', detail: 'provider ' + qr.currency + ' vs order ' + order.currency, correlationId: corr });
      await q("UPDATE payment_orders SET status='MANUAL_REVIEW', updated_at=now() WHERE id=$1", [orderId]);
      await recordAuditTx(q, { actorUserId: null, actorType: 'system', action: 'recovery_currency_mismatch', targetType: 'ORDER', targetId: orderId, beforeState: st, afterState: 'MANUAL_REVIEW', reason: 'CURRENCY_MISMATCH', correlationId: corr });
      return { outcome: 'MANUAL_REVIEW' as const, detail: 'CURRENCY_MISMATCH' };
    }
    // Case G:providerPaymentId 已关联其它订单 → fail closed
    if (qr.providerPaymentId) {
      const other = await q('SELECT id FROM payment_orders WHERE provider=$1 AND provider_payment_id=$2 AND id <> $3', [order.provider, qr.providerPaymentId, orderId]);
      if (other.length > 0) {
        await createManualReviewTx(q, { kind: 'ORDER', orderId, refundId: null, reasonCode: 'PAYMENT_ID_CONFLICT', detail: 'providerPaymentId ' + qr.providerPaymentId + ' 已关联 ' + String((other[0] as Record<string, unknown>).id), correlationId: corr });
        await q("UPDATE payment_orders SET status='MANUAL_REVIEW', updated_at=now() WHERE id=$1", [orderId]);
        await recordAuditTx(q, { actorUserId: null, actorType: 'system', action: 'recovery_payment_id_conflict', targetType: 'ORDER', targetId: orderId, beforeState: st, afterState: 'MANUAL_REVIEW', reason: 'PAYMENT_ID_CONFLICT', correlationId: corr });
        return { outcome: 'MANUAL_REVIEW' as const, detail: 'PAYMENT_ID_CONFLICT' };
      }
    }
    await q("UPDATE payment_orders SET status='PAID', provider_payment_id=$2, paid_at=now(), updated_at=now() WHERE id=$1", [orderId, qr.providerPaymentId]);
    await recordAuditTx(q, { actorUserId: null, actorType: 'system', action: 'recovery_marked_paid', targetType: 'ORDER', targetId: orderId, beforeState: st, afterState: 'PAID', reason: 'provider query SUCCESS', correlationId: corr });
    await insertAttempt(q, { orderId, trigger: opts.trigger, providerResult: 'SUCCESS', outcome: 'FULFILLED', detail: 'provider 查询成功 → PAID → 履约', correlationId: corr });
    return { outcome: 'PAID' as const, detail: 'PAID' };
  });
  if (txnResult.outcome === 'PAID') {
    try {
      const ok = await fulfillOrder(orderId);
      if (ok) {
        await incrMetric('payment_recovery_success_total', 1);
        paymentLog('recovery_fulfilled', { orderId, trigger: opts.trigger, correlationId: corr });
        return { outcome: 'FULFILLED', detail: 'lost-webhook 恢复履约成功(Case A)' };
      }
      return attempt(null, 'SUCCESS', 'ERROR', 'FULFILLMENT_RETURNED_FALSE');
    } catch (e) {
      if (e instanceof FulfillmentConflictError) {
        await toOrderManualReview(orderId, 'ECONOMIC_CONFLICT', (e as Error).message, corr);
        return attempt(null, 'SUCCESS', 'MANUAL_REVIEW', '经济冲突,转人工');
      }
      return attempt(null, 'SUCCESS', 'ERROR', 'FULFILLMENT_ERROR:' + (e as Error).message.slice(0, 120));
    }
  }
  if (txnResult.outcome === 'MANUAL_REVIEW') {
    await refreshManualReviewGauge();
    return attempt(null, 'SUCCESS', 'MANUAL_REVIEW', txnResult.detail);
  }
  // NOOP_TERMINAL / NOOP_ALREADY_FULFILLED(事务内未记录 attempt,此处补记)
  return attempt(null, 'SUCCESS', txnResult.outcome, txnResult.detail);
}

/** §9:stale PENDING 订单扫描(阈值可配置;绝不硬编码) */
export async function recoverStaleOrders(opts: {
  staleMinutes?: number; limit?: number; trigger?: RecoveryTrigger;
} = {}): Promise<{ scanned: number; results: Array<{ orderId: string; outcome: RecoveryOutcome }> }> {
  const cfg = paymentOpsConfig();
  const minutes = opts.staleMinutes ?? cfg.pendingStaleMinutes;
  const rows = await getSqlDriver().query(
    "SELECT id FROM payment_orders WHERE status IN ('CREATED','PENDING_PAYMENT') AND updated_at <= now() - make_interval(mins => $1) ORDER BY updated_at ASC LIMIT $2",
    [minutes, opts.limit ?? 20],
  );
  const results: Array<{ orderId: string; outcome: RecoveryOutcome }> = [];
  for (const r of rows as Array<Record<string, unknown>>) {
    const id = String(r.id);
    const res = await recoverOrder(id, { trigger: opts.trigger ?? 'STALE_JOB' });
    results.push({ orderId: id, outcome: res.outcome });
  }
  return { scanned: rows.length, results };
}
