/**
 * Stage 8-E MANUAL_REVIEW 产品化(§19/§20)—— 队列/详情/状态迁移;
 * 管理员动作只能走 domain service(§20/§36 E11/E12:禁 Set credits / Set ends_at / 直接改库履约)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { recordAuditTx } from './audit.js';
import { setGauge } from './metrics.js';
import { paymentLog } from './log.js';
import { sanitizeReason } from './log-redaction.js';

export type ManualReviewReason =
  | 'AMOUNT_MISMATCH' | 'CURRENCY_MISMATCH' | 'PAYMENT_ID_CONFLICT' | 'CREDIT_INSUFFICIENT'
  | 'MEMBERSHIP_REFUND_POLICY' | 'PARTIAL_REFUND_POLICY' | 'PROVIDER_CONFLICT' | 'REFUND_PROVIDER_FAILED'
  | 'ECONOMIC_CONFLICT' | 'UNKNOWN_INCONSISTENCY';
export type ManualReviewStatus = 'OPEN' | 'REVIEWING' | 'RESOLVED' | 'ESCALATED';

type TxQ = (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export interface ManualReviewRow {
  id: string;
  kind: 'ORDER' | 'REFUND';
  orderId: string | null;
  refundId: string | null;
  reasonCode: ManualReviewReason;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: ManualReviewStatus;
  detail: string;
  correlationId: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

const SEVERITY: Record<ManualReviewReason, 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'> = {
  AMOUNT_MISMATCH: 'HIGH',
  CURRENCY_MISMATCH: 'HIGH',
  PAYMENT_ID_CONFLICT: 'CRITICAL',
  CREDIT_INSUFFICIENT: 'MEDIUM',
  MEMBERSHIP_REFUND_POLICY: 'MEDIUM',
  PARTIAL_REFUND_POLICY: 'MEDIUM',
  PROVIDER_CONFLICT: 'CRITICAL',
  REFUND_PROVIDER_FAILED: 'HIGH',
  ECONOMIC_CONFLICT: 'CRITICAL',
  UNKNOWN_INCONSISTENCY: 'HIGH',
};

/** 事务内打开人工审核(同域操作同事务,§35);同 (order, reason) 未关闭项去重 */
export async function createManualReviewTx(q: TxQ, opts: {
  kind: 'ORDER' | 'REFUND'; orderId: string | null; refundId: string | null;
  reasonCode: ManualReviewReason; detail: string; correlationId: string | null;
}): Promise<string | null> {
  const id = 'mr-' + randomUUID();
  const rows = await q(
    `INSERT INTO manual_reviews (id, kind, order_id, refund_id, reason_code, severity, status, detail, correlation_id)
     VALUES ($1,$2,$3,$4,$5,$6,'OPEN',$7,$8)
     ON CONFLICT (order_id, reason_code) WHERE status IN ('OPEN','REVIEWING') AND order_id IS NOT NULL DO NOTHING
     RETURNING id`,
    [id, opts.kind, opts.orderId, opts.refundId, opts.reasonCode, SEVERITY[opts.reasonCode], sanitizeReason(opts.detail), opts.correlationId],
  );
  if (rows.length === 0) {
    const existing = await q('SELECT id FROM manual_reviews WHERE order_id=$1 AND reason_code=$2 AND status IN ($3,$4)', [opts.orderId, opts.reasonCode, 'OPEN', 'REVIEWING']);
    return existing.length > 0 ? String((existing[0] as Record<string, unknown>).id) : id;
  }
  paymentLog('manual_review_opened', { orderId: opts.orderId, refundId: opts.refundId, reason: opts.reasonCode, correlationId: opts.correlationId });
  return id;
}

/** 独立打开(非事务场景) */
export async function openManualReview(opts: {
  kind: 'ORDER' | 'REFUND'; orderId: string | null; refundId: string | null;
  reasonCode: ManualReviewReason; detail: string; correlationId: string | null;
}): Promise<string | null> {
  const driver = getSqlDriver();
  const id = await driver.transaction(async (q) => createManualReviewTx(q, opts));
  if (id) await refreshManualReviewGauge();
  return id;
}

export async function refreshManualReviewGauge(): Promise<void> {
  try {
    const rows = await getSqlDriver().query("SELECT count(*)::bigint AS n FROM manual_reviews WHERE status IN ('OPEN','REVIEWING','ESCALATED')");
    await setGauge('manual_review_open_total', Number((rows[0] as Record<string, unknown>).n));
  } catch { /* 指标非阻断 */ }
}

function rowToReview(r: Record<string, unknown>): ManualReviewRow {
  return {
    id: String(r.id), kind: r.kind as ManualReviewRow['kind'],
    orderId: r.order_id === null ? null : String(r.order_id), refundId: r.refund_id === null ? null : String(r.refund_id),
    reasonCode: r.reason_code as ManualReviewReason, severity: r.severity as ManualReviewRow['severity'],
    status: r.status as ManualReviewStatus, detail: String(r.detail),
    correlationId: r.correlation_id === null ? null : String(r.correlation_id),
    createdAt: String(r.created_at), updatedAt: String(r.updated_at),
    resolvedAt: r.resolved_at === null ? null : String(r.resolved_at), resolvedBy: r.resolved_by === null ? null : String(r.resolved_by),
  };
}

export async function listManualReviews(opts: {
  status?: ManualReviewStatus; reasonCode?: string; kind?: string; orderId?: string; limit?: number;
} = {}): Promise<ManualReviewRow[]> {
  const rows = await getSqlDriver().query(
    `SELECT * FROM manual_reviews
     WHERE ($1::text IS NULL OR status=$1) AND ($2::text IS NULL OR reason_code=$2)
       AND ($3::text IS NULL OR kind=$3) AND ($4::text IS NULL OR order_id=$4)
     ORDER BY created_at DESC LIMIT $5`,
    [opts.status ?? null, opts.reasonCode ?? null, opts.kind ?? null, opts.orderId ?? null, opts.limit ?? 100],
  );
  return rows.map((r) => rowToReview(r as Record<string, unknown>));
}

export async function getManualReview(id: string): Promise<ManualReviewRow | null> {
  const rows = await getSqlDriver().query('SELECT * FROM manual_reviews WHERE id=$1', [id]);
  return rows.length === 0 ? null : rowToReview(rows[0] as Record<string, unknown>);
}

/** 状态迁移(管理员动作,§20;audit 同事务) */
export async function transitionManualReview(opts: {
  id: string; to: 'REVIEWING' | 'RESOLVED' | 'ESCALATED'; actorUserId: string; reason: string;
}): Promise<ManualReviewRow | null> {
  const driver = getSqlDriver();
  const result = await driver.transaction(async (q) => {
    const locked = await q('SELECT * FROM manual_reviews WHERE id=$1 FOR UPDATE', [opts.id]);
    if (locked.length === 0) return null;
    const before = locked[0] as Record<string, unknown>;
    const rows = await q(
      'UPDATE manual_reviews SET status=$2, updated_at=now(), resolved_at=CASE WHEN $2 IN ($3,$4) THEN now() ELSE resolved_at END, resolved_by=CASE WHEN $2 IN ($3,$4) THEN $5 ELSE resolved_by END WHERE id=$1 RETURNING *',
      [opts.id, opts.to, 'RESOLVED', 'ESCALATED', opts.actorUserId],
    );
    await recordAuditTx(q, {
      actorUserId: opts.actorUserId, actorType: 'admin', action: 'manual_review_' + opts.to.toLowerCase(),
      targetType: 'MANUAL_REVIEW', targetId: opts.id, beforeState: String(before.status), afterState: opts.to,
      reason: opts.reason, correlationId: before.correlation_id === null ? null : String(before.correlation_id),
    });
    return rows.length > 0 ? rowToReview(rows[0] as Record<string, unknown>) : rowToReview(before);
  });
  if (result) await refreshManualReviewGauge();
  return result;
}

/** 管理员详情聚合(§20):order snapshot / SKU snapshot / events / provider ids / ledger / membership / refunds / audit / findings */
export async function getManualReviewDetail(id: string): Promise<Record<string, unknown>> {
  const review = await getManualReview(id);
  if (!review) throw new Error('人工审核不存在');
  const driver = getSqlDriver();
  const out: Record<string, unknown> = { review };
  if (review.orderId) {
    const o = await driver.query('SELECT * FROM payment_orders WHERE id=$1', [review.orderId]);
    if (o.length > 0) {
      const order = o[0] as Record<string, unknown>;
      out.order = order;
      out.skuSnapshot = await driver.query('SELECT * FROM purchasable_products WHERE id=$1 AND version=$2', [order.sku, order.product_version]);
      out.paymentEvents = await driver.query('SELECT id, provider_event_id, event_type, normalized_event, signature_status, processing_status, amount_minor, currency, error_code, received_at, processed_at, correlation_id FROM payment_events WHERE order_id=$1 ORDER BY received_at DESC LIMIT 50', [review.orderId]);
      out.ledgerEntries = await driver.query('SELECT id, entry_type, amount, balance_after, reason, reference_type, reference_id, created_at FROM credit_ledger WHERE user_id=$1 AND reference_type LIKE $2 ORDER BY created_at DESC LIMIT 50', [order.user_id, 'payment_%']);
      out.memberships = await driver.query('SELECT * FROM memberships WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20', [order.user_id]);
      out.refunds = await driver.query('SELECT * FROM refunds WHERE order_id=$1 ORDER BY created_at DESC LIMIT 20', [review.orderId]);
      out.recoveryAttempts = await driver.query('SELECT * FROM payment_recovery_attempts WHERE order_id=$1 ORDER BY created_at DESC LIMIT 50', [review.orderId]);
    }
  }
  out.audit = await driver.query('SELECT * FROM payment_operation_audit WHERE target_id=$1 ORDER BY created_at DESC LIMIT 100', [id]);
  return out;
}

/** 对账发现(§16:reconciliation findings)按 order 聚合给人工审核列表用 */
export async function listOpenReviewSummary(): Promise<Array<Record<string, unknown>>> {
  return getSqlDriver().query("SELECT id, kind, order_id, refund_id, reason_code, severity, status, detail, created_at FROM manual_reviews WHERE status IN ('OPEN','REVIEWING','ESCALATED') ORDER BY severity DESC, created_at DESC LIMIT 200");
}
