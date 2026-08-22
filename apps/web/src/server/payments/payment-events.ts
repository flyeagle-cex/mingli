/**
 * 支付事件处理(§34-§45;Stage 8-E 强化 §14/§25)—— 验签 → 事件入账(幂等)→ 归一化事件分流 → 校验矩阵 → 原子履约。
 * - UNIQUE(provider, provider_event_id):Provider 重试最多处理一次(§42);
 * - providerPaymentId 第二层幂等(§43);履约再经 Ledger 唯一约束兜底(§44);
 * - 验签失败 → FAILED_PERMANENT,绝无履约(§81);
 * - §14:业务层只认归一化领域事件,不依赖支付宝原始 trade_status;
 * - 金额/币种/支付ID冲突:维持 8-D 语义(不履约、事件 FAILED_PERMANENT)+ 新增 MANUAL_REVIEW 队列行(§19)。
 */
import { createHash } from 'node:crypto';
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { alipayProvider } from './alipay-provider.js';
import { getOrderByProviderPaymentId, getOrder, markPaid, markFailed } from './orders.js';
import { fulfillOrder } from './fulfillment.js';
import { openManualReview } from './manual-reviews.js';
import { incrMetric } from './metrics.js';
import { paymentLog } from './log.js';

export type EventProcessingStatus = 'RECEIVED' | 'VERIFIED' | 'PROCESSING' | 'PROCESSED' | 'FAILED_RETRYABLE' | 'FAILED_PERMANENT';

export interface ProcessOutcome {
  status: EventProcessingStatus;
  orderId: string | null;
  fulfilled: boolean;
  errorCode: string;
}

async function recordEvent(opts: {
  provider: string; providerEventId: string; eventType: string; normalizedEvent: string; bodyHash: string;
  signatureStatus: 'VALID' | 'INVALID' | 'NOT_VERIFIED'; processingStatus: EventProcessingStatus;
  orderId: string | null; providerPaymentId: string | null; amountMinor: number | null; currency: string | null;
  correlationId: string | null; errorCode: string;
}): Promise<{ inserted: boolean; id: string }> {
  const id = 'pe-' + randomUUID();
  const rows = await getSqlDriver().query(
    `INSERT INTO payment_events (id, provider, provider_event_id, event_type, normalized_event, body_hash, signature_status, processing_status, order_id, provider_payment_id, amount_minor, currency, correlation_id, error_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (provider, provider_event_id) DO NOTHING RETURNING id`,
    [id, opts.provider, opts.providerEventId, opts.eventType, opts.normalizedEvent, opts.bodyHash, opts.signatureStatus, opts.processingStatus,
     opts.orderId, opts.providerPaymentId, opts.amountMinor, opts.currency, opts.correlationId, opts.errorCode],
  );
  if (rows.length === 0) {
    const existing = await getSqlDriver().query('SELECT * FROM payment_events WHERE provider=$1 AND provider_event_id=$2', [opts.provider, opts.providerEventId]);
    const e = existing[0] as Record<string, unknown>;
    return { inserted: false, id: String(e.id) };
  }
  return { inserted: true, id };
}

async function setProcessingStatus(id: string, status: EventProcessingStatus, errorCode = ''): Promise<void> {
  await getSqlDriver().query(
    'UPDATE payment_events SET processing_status=$2, processed_at=now(), error_code=$3 WHERE id=$1',
    [id, status, errorCode.slice(0, 200)],
  );
}

/** 处理一条 provider 异步通知(原始 body;验签为唯一支付证据) */
export async function processProviderNotification(rawBody: string): Promise<ProcessOutcome> {
  const bodyHash = createHash('sha256').update(rawBody).digest('hex');
  const signatureValid = alipayProvider.verifyNotification(rawBody);
  if (!signatureValid) {
    await incrMetric('webhooks_invalid_signature_total', 1);
    const params = parseBodySafe(rawBody);
    await recordEvent({
      provider: 'alipay', providerEventId: params.notify_id ?? 'unknown-' + randomUUID(), eventType: params.trade_status ?? 'UNKNOWN',
      normalizedEvent: 'UNKNOWN', bodyHash, signatureStatus: 'INVALID', processingStatus: 'FAILED_PERMANENT',
      orderId: null, providerPaymentId: null, amountMinor: null, currency: null, correlationId: null, errorCode: 'INVALID_SIGNATURE',
    });
    return { status: 'FAILED_PERMANENT', orderId: null, fulfilled: false, errorCode: 'INVALID_SIGNATURE' };
  }
  let event;
  try {
    event = alipayProvider.parseNotification(rawBody);
  } catch {
    await incrMetric('webhooks_malformed_total', 1);
    await recordEvent({
      provider: 'alipay', providerEventId: 'parse-' + randomUUID(), eventType: 'PARSE_ERROR',
      normalizedEvent: 'UNKNOWN', bodyHash, signatureStatus: 'VALID', processingStatus: 'FAILED_PERMANENT',
      orderId: null, providerPaymentId: null, amountMinor: null, currency: null, correlationId: null, errorCode: 'PARSE_ERROR',
    });
    return { status: 'FAILED_PERMANENT', orderId: null, fulfilled: false, errorCode: 'PARSE_ERROR' };
  }

  const normalized = alipayProvider.normalizeEvent(event.eventType);
  const correlationId = event.outTradeNo || null;

  // 事件幂等(§42)
  const rec = await recordEvent({
    provider: event.provider, providerEventId: event.providerEventId, eventType: event.eventType, normalizedEvent: normalized, bodyHash,
    signatureStatus: 'VALID', processingStatus: 'PROCESSING', orderId: event.outTradeNo || null,
    providerPaymentId: event.providerPaymentId, amountMinor: event.amountMinor, currency: event.currency, correlationId, errorCode: '',
  });
  if (!rec.inserted) {
    await incrMetric('webhooks_duplicate_total', 1);
    return { status: 'PROCESSED', orderId: event.outTradeNo || null, fulfilled: true, errorCode: 'DUPLICATE_EVENT' };
  }

  // §14:归一化事件分流 —— 只有 PAYMENT_SUCCEEDED 才进入履约矩阵
  if (normalized === 'PAYMENT_CLOSED' || normalized === 'PAYMENT_FAILED') {
    if (event.outTradeNo) await markFailed(event.outTradeNo, 'PROVIDER_' + normalized);
    await setProcessingStatus(rec.id, 'PROCESSED', 'PROVIDER_' + normalized);
    await incrMetric('payments_failed_total', 1);
    paymentLog('payment_closed_event', { orderId: event.outTradeNo || null, correlationId });
    return { status: 'PROCESSED', orderId: event.outTradeNo, fulfilled: false, errorCode: 'PROVIDER_' + normalized };
  }
  if (normalized !== 'PAYMENT_SUCCEEDED') {
    // 未预期 provider 事件(§25):记录 + 拒绝履约,fail closed
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'UNSUPPORTED_EVENT');
    paymentLog('unsupported_payment_event', { orderId: event.outTradeNo || null, rawEvent: event.eventType, correlationId });
    return { status: 'FAILED_PERMANENT', orderId: event.outTradeNo, fulfilled: false, errorCode: 'UNSUPPORTED_EVENT' };
  }

  // 校验矩阵(§38):订单存在 / 归属 / 金额 / 币种 / 商户
  const order = await getOrder(event.outTradeNo);
  if (!order) {
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'UNKNOWN_ORDER');
    return { status: 'FAILED_PERMANENT', orderId: event.outTradeNo, fulfilled: false, errorCode: 'UNKNOWN_ORDER' };
  }
  if (order.provider !== event.provider) {
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'PROVIDER_MISMATCH');
    return { status: 'FAILED_PERMANENT', orderId: order.id, fulfilled: false, errorCode: 'PROVIDER_MISMATCH' };
  }
  if (order.amountMinor !== event.amountMinor) {
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'AMOUNT_MISMATCH');
    // §19:金额不符进入人工审核队列(订单状态不动,维持 8-D 语义)
    await openManualReview({ kind: 'ORDER', orderId: order.id, refundId: null, reasonCode: 'AMOUNT_MISMATCH', detail: 'webhook 金额 ' + event.amountMinor + ' vs 订单 ' + order.amountMinor, correlationId });
    return { status: 'FAILED_PERMANENT', orderId: order.id, fulfilled: false, errorCode: 'AMOUNT_MISMATCH' };
  }
  if (order.currency !== event.currency) {
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'CURRENCY_MISMATCH');
    await openManualReview({ kind: 'ORDER', orderId: order.id, refundId: null, reasonCode: 'CURRENCY_MISMATCH', detail: 'webhook 币种 ' + event.currency + ' vs 订单 ' + order.currency, correlationId });
    return { status: 'FAILED_PERMANENT', orderId: order.id, fulfilled: false, errorCode: 'CURRENCY_MISMATCH' };
  }

  // 支付 ID 第二层幂等(§43):同一 trade_no 已关联别的订单 → 拒绝 + 人工审核(§7 Case G)
  const other = await getOrderByProviderPaymentId(event.provider, event.providerPaymentId);
  if (other && other.id !== order.id) {
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'PAYMENT_ID_CONFLICT');
    await openManualReview({ kind: 'ORDER', orderId: order.id, refundId: null, reasonCode: 'PAYMENT_ID_CONFLICT', detail: 'providerPaymentId ' + event.providerPaymentId + ' 已关联订单 ' + other.id, correlationId });
    return { status: 'FAILED_PERMANENT', orderId: order.id, fulfilled: false, errorCode: 'PAYMENT_ID_CONFLICT' };
  }

  // 状态机:已履约 → 幂等返回(§40)
  if (order.status === 'FULFILLED') {
    await setProcessingStatus(rec.id, 'PROCESSED', 'ALREADY_FULFILLED');
    return { status: 'PROCESSED', orderId: order.id, fulfilled: true, errorCode: 'ALREADY_FULFILLED' };
  }
  if (!['CREATED', 'PENDING_PAYMENT', 'PAID'].includes(order.status)) {
    await setProcessingStatus(rec.id, 'FAILED_PERMANENT', 'BAD_ORDER_STATE');
    return { status: 'FAILED_PERMANENT', orderId: order.id, fulfilled: false, errorCode: 'BAD_ORDER_STATE' };
  }

  try {
    const paid = await markPaid(order.id, event.providerPaymentId);
    if (!paid) {
      await setProcessingStatus(rec.id, 'FAILED_RETRYABLE', 'ORDER_STATE_RACE');
      return { status: 'FAILED_RETRYABLE', orderId: order.id, fulfilled: false, errorCode: 'ORDER_STATE_RACE' };
    }
    const fulfilled = await fulfillOrder(order.id);
    if (fulfilled) {
      await incrMetric('payments_succeeded_total', 1);
      paymentLog('payment_fulfilled', { orderId: order.id, correlationId });
    }
    await setProcessingStatus(rec.id, 'PROCESSED', fulfilled ? '' : 'FULFILLMENT_DENIED');
    return { status: 'PROCESSED', orderId: order.id, fulfilled, errorCode: fulfilled ? '' : 'FULFILLMENT_DENIED' };
  } catch {
    // DB 暂时失败 → 事件保持 retryable(§88);重放因事件/支付/履约三层幂等而安全(§89)
    await setProcessingStatus(rec.id, 'FAILED_RETRYABLE', 'PROCESSING_ERROR');
    return { status: 'FAILED_RETRYABLE', orderId: order.id, fulfilled: false, errorCode: 'PROCESSING_ERROR' };
  }
}

import { parseFormBody } from './alipay-provider.js';
function parseBodySafe(raw: string): Record<string, string> {
  try { return parseFormBody(raw); } catch { return {}; }
}
