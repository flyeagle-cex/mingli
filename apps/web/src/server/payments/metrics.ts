/**
 * Stage 8-E 支付指标(§29/§30)—— DB 持久计数/仪表(多进程安全,PG 为共享真相);
 * 无 Redis/Prometheus 依赖;alert 规则消费 payment_metrics(见 PAYMENT_OBSERVABILITY.md)。
 * counter:加;gauge:设;ms_sum/ms_count:时长累计对(avg = sum/count)。
 */
import { getSqlDriver } from '../db/sql-driver.js';

export type MetricKind = 'counter' | 'gauge' | 'ms_sum' | 'ms_count';

const KNOWN: Record<string, MetricKind> = {
  payments_created_total: 'counter',
  payments_succeeded_total: 'counter',
  payments_failed_total: 'counter',
  payments_pending_total: 'gauge',
  fulfillments_total: 'counter',
  fulfillment_failures_total: 'counter',
  refunds_requested_total: 'counter',
  refunds_succeeded_total: 'counter',
  refunds_failed_total: 'counter',
  webhooks_received_total: 'counter',
  webhooks_invalid_signature_total: 'counter',
  webhooks_duplicate_total: 'counter',
  webhooks_oversized_total: 'counter',
  webhooks_malformed_total: 'counter',
  webhooks_burst_total: 'counter',
  payment_recovery_attempt_total: 'counter',
  payment_recovery_success_total: 'counter',
  reconciliation_mismatch_total: 'gauge',
  manual_review_open_total: 'gauge',
  checkout_create_duration_ms_sum: 'ms_sum',
  checkout_create_duration_ms_count: 'ms_count',
  webhook_processing_duration_ms_sum: 'ms_sum',
  webhook_processing_duration_ms_count: 'ms_count',
  payment_to_fulfillment_duration_ms_sum: 'ms_sum',
  payment_to_fulfillment_duration_ms_count: 'ms_count',
  refund_duration_ms_sum: 'ms_sum',
  refund_duration_ms_count: 'ms_count',
  provider_query_duration_ms_sum: 'ms_sum',
  provider_query_duration_ms_count: 'ms_count',
};

export async function incrMetric(name: string, delta = 1): Promise<void> {
  const kind = KNOWN[name] ?? 'counter';
  try {
    await getSqlDriver().query(
      'INSERT INTO payment_metrics (name, kind, value, updated_at) VALUES ($1,$2,$3,now()) ON CONFLICT (name) DO UPDATE SET value = payment_metrics.value + EXCLUDED.value, updated_at = now()',
      [name, kind, delta],
    );
  } catch {
    /* 指标失败绝不阻断支付 */
  }
}

export async function setGauge(name: string, value: number): Promise<void> {
  try {
    await getSqlDriver().query(
      'INSERT INTO payment_metrics (name, kind, value, updated_at) VALUES ($1,$2,$3,now()) ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value, updated_at = now()',
      [name, 'gauge', value],
    );
  } catch { /* 指标失败绝不阻断支付 */ }
}

export async function recordDuration(name: string, ms: number): Promise<void> {
  if (!(ms >= 0)) return;
  await Promise.all([
    incrMetric(name + '_ms_sum', Math.round(ms)),
    incrMetric(name + '_ms_count', 1),
  ]);
}

export async function getMetrics(): Promise<Record<string, { kind: string; value: number; updatedAt: string }>> {
  const rows = await getSqlDriver().query('SELECT name, kind, value::bigint AS value, updated_at FROM payment_metrics ORDER BY name');
  const out: Record<string, { kind: string; value: number; updatedAt: string }> = {};
  for (const r of rows as Array<Record<string, unknown>>) {
    out[String(r.name)] = { kind: String(r.kind), value: Number(r.value), updatedAt: String(r.updated_at) };
  }
  return out;
}
