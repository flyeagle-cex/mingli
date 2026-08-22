/**
 * PaymentOrder 状态机(§22-§25):CREATED→PENDING_PAYMENT→PAID→FULFILLING→FULFILLED;
 * 终态 CANCELLED/EXPIRED/FAILED/REFUND_PENDING/REFUNDED。无 paid 布尔(§23)。
 * 幂等:UNIQUE(user_id, idempotency_key) + UNIQUE(provider, provider_payment_id)(§30/§31/§43)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { getProduct } from './catalog.js';

export type OrderStatus = 'CREATED' | 'PENDING_PAYMENT' | 'PAID' | 'FULFILLING' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED' | 'MANUAL_REVIEW';

export interface PaymentOrder {
  id: string;
  userId: string;
  sku: string;
  productVersion: number;
  displayName: string;
  amountMinor: number;
  currency: string;
  benefitSnapshot: { credits: number; membershipDays: number; planId: string | null };
  provider: string;
  status: OrderStatus;
  providerCheckoutId: string | null;
  providerPaymentId: string | null;
  idempotencyKey: string;
  requestId: string;
  correlationId: string | null;
  paidAt: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function uuid(prefix: string): string { return prefix + '-' + randomUUID(); }

/** 创建订单(服务端定价;幂等:同 key 返回既有订单,§30) */
export async function createOrder(opts: { userId: string; sku: string; requestId: string; idempotencyKey: string }): Promise<PaymentOrder> {
  const driver = getSqlDriver();
  const existing = await driver.query('SELECT * FROM payment_orders WHERE user_id = $1 AND idempotency_key = $2', [opts.userId, opts.idempotencyKey]);
  if (existing.length > 0) return rowToOrder(existing[0] as Record<string, unknown>);
  const product = await getProduct(opts.sku);
  if (!product) throw new Error('SKU 不存在: ' + opts.sku);
  const orderId = uuid('po');
  await driver.query(
    `INSERT INTO payment_orders (id, user_id, sku, product_version, display_name, amount_minor, currency, benefit_snapshot, provider, status, idempotency_key, request_id, correlation_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'CREATED',$10,$11,$1)`,
    [orderId, opts.userId, product.sku, product.version, product.displayName, product.amountMinor, product.currency,
     JSON.stringify({ credits: product.credits, membershipDays: product.membershipDays, planId: product.membershipPlanId }),
     'alipay', opts.idempotencyKey, opts.requestId],
  );
  const rows = await driver.query('SELECT * FROM payment_orders WHERE id = $1', [orderId]);
  return rowToOrder(rows[0] as Record<string, unknown>);
}

export async function getOrder(orderId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query('SELECT * FROM payment_orders WHERE id = $1', [orderId]);
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function getOrderByProviderPaymentId(provider: string, providerPaymentId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query('SELECT * FROM payment_orders WHERE provider = $1 AND provider_payment_id = $2', [provider, providerPaymentId]);
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function listOrders(userId: string, limit = 50): Promise<PaymentOrder[]> {
  const rows = await getSqlDriver().query('SELECT * FROM payment_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2', [userId, limit]);
  return rows.map((r) => rowToOrder(r as Record<string, unknown>));
}

/** PAID(仅 CREATED/PENDING_PAYMENT→PAID;金额/币种匹配由 webhook 层校验后调用) */
export async function markPaid(orderId: string, providerPaymentId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query(
    "UPDATE payment_orders SET status='PAID', provider_payment_id=$2, paid_at=now(), updated_at=now() WHERE id=$1 AND status IN ('CREATED','PENDING_PAYMENT') RETURNING *",
    [orderId, providerPaymentId],
  );
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function markFulfilling(orderId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query(
    "UPDATE payment_orders SET status='FULFILLING', updated_at=now() WHERE id=$1 AND status='PAID' RETURNING *",
    [orderId],
  );
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function markFulfilled(orderId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query(
    "UPDATE payment_orders SET status='FULFILLED', fulfilled_at=now(), updated_at=now() WHERE id=$1 AND status='FULFILLING' RETURNING *",
    [orderId],
  );
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function markRefunded(orderId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query(
    "UPDATE payment_orders SET status='REFUNDED', refunded_at=now(), updated_at=now() WHERE id=$1 AND status IN ('PAID','FULFILLED','REFUND_PENDING') RETURNING *",
    [orderId],
  );
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function markRefundPending(orderId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query(
    "UPDATE payment_orders SET status='REFUND_PENDING', updated_at=now() WHERE id=$1 AND status IN ('PAID','FULFILLED') RETURNING *",
    [orderId],
  );
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function markFailed(orderId: string, _reason: string): Promise<void> {
  void _reason;
  await getSqlDriver().query(
    "UPDATE payment_orders SET status='FAILED', updated_at=now() WHERE id=$1 AND status IN ('CREATED','PENDING_PAYMENT')",
    [orderId],
  );
}

/** Stage 8-E(§7/§19):无法安全自动处理 → MANUAL_REVIEW(订单级) */
export async function markManualReview(orderId: string): Promise<PaymentOrder | null> {
  const rows = await getSqlDriver().query(
    "UPDATE payment_orders SET status='MANUAL_REVIEW', updated_at=now() WHERE id=$1 AND status IN ('CREATED','PENDING_PAYMENT','PAID','FULFILLING') RETURNING *",
    [orderId],
  );
  return rows.length === 0 ? null : rowToOrder(rows[0] as Record<string, unknown>);
}

export async function orderCounts(): Promise<Record<string, number>> {
  const rows = await getSqlDriver().query('SELECT status, count(*)::int n FROM payment_orders GROUP BY status');
  const out: Record<string, number> = {};
  for (const r of rows as Array<Record<string, unknown>>) out[String(r.status)] = Number(r.n);
  return out;
}

function rowToOrder(r: Record<string, unknown>): PaymentOrder {
  return {
    id: String(r.id), userId: String(r.user_id), sku: String(r.sku), productVersion: Number(r.product_version),
    displayName: String(r.display_name), amountMinor: Number(r.amount_minor), currency: String(r.currency),
    benefitSnapshot: (typeof r.benefit_snapshot === 'string' ? JSON.parse(r.benefit_snapshot) : r.benefit_snapshot) as PaymentOrder['benefitSnapshot'],
    provider: String(r.provider), status: r.status as OrderStatus,
    providerCheckoutId: r.provider_checkout_id === null ? null : String(r.provider_checkout_id),
    providerPaymentId: r.provider_payment_id === null ? null : String(r.provider_payment_id),
    idempotencyKey: String(r.idempotency_key), requestId: String(r.request_id),
    correlationId: r.correlation_id === null || r.correlation_id === undefined ? null : String(r.correlation_id),
    paidAt: r.paid_at === null ? null : String(r.paid_at), fulfilledAt: r.fulfilled_at === null ? null : String(r.fulfilled_at),
    cancelledAt: r.cancelled_at === null ? null : String(r.cancelled_at), refundedAt: r.refunded_at === null ? null : String(r.refunded_at),
    createdAt: String(r.created_at), updatedAt: String(r.updated_at),
  };
}
