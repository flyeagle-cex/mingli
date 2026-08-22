/**
 * GET /api/admin/payments/overview(§75;Stage 8-E §29/§32)—— 支付概览 + 运营指标 + 人工审核 + 恢复统计。
 * 不含虚假 Revenue;沙箱明确标注 TEST MODE(§117)。
 */
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { orderCounts } from '@/server/payments/orders';
import { membershipCounts } from '@/server/payments/memberships';
import { refundCounts } from '@/server/payments/refunds';
import { paymentConfig } from '@/server/payments/alipay-provider';
import { getSqlDriver } from '@/server/db/sql-driver';
import { getMetrics, setGauge } from '@/server/payments/metrics';
import { refreshManualReviewGauge } from '@/server/payments/manual-reviews';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const orders = await orderCounts();
  const memberships = await membershipCounts();
  const refunds = await refundCounts();
  // 8-E 仪表:待支付/人工审核(§29)
  await setGauge('payments_pending_total', (orders.CREATED ?? 0) + (orders.PENDING_PAYMENT ?? 0));
  await refreshManualReviewGauge();
  const events = await getSqlDriver().query(
    "SELECT count(*) FILTER (WHERE signature_status='INVALID')::int AS invalid_sig, count(*) FILTER (WHERE processing_status='FAILED_PERMANENT')::int AS failed, count(*) FILTER (WHERE processing_status='FAILED_RETRYABLE')::int AS retryable FROM payment_events",
  );
  const e = events[0] as Record<string, unknown>;
  const recovery = await getSqlDriver().query(
    "SELECT count(*)::int AS attempts, count(*) FILTER (WHERE outcome='FULFILLED')::int AS fulfilled, count(*) FILTER (WHERE outcome='MANUAL_REVIEW')::int AS manual FROM payment_recovery_attempts",
  );
  const rc = recovery[0] as Record<string, unknown>;
  const reviews = await getSqlDriver().query(
    "SELECT count(*) FILTER (WHERE status IN ('OPEN','REVIEWING','ESCALATED'))::int AS open, count(*) FILTER (WHERE status='RESOLVED')::int AS resolved FROM manual_reviews",
  );
  const mr = reviews[0] as Record<string, unknown>;
  const metrics = await getMetrics();
  const cfg = paymentConfig();
  return NextResponse.json({
    testMode: cfg.mode === 'sandbox',
    paymentEnabled: cfg.enabled,
    orders, memberships, refunds,
    webhook: { invalidSignatures: Number(e.invalid_sig), failedPermanent: Number(e.failed), retryable: Number(e.retryable) },
    recovery: { attempts: Number(rc.attempts), fulfilled: Number(rc.fulfilled), manualReview: Number(rc.manual) },
    manualReview: { open: Number(mr.open), resolved: Number(mr.resolved) },
    metrics,
    note: '金额为已确认支付事件的整数分合计口径;本阶段无真实商户凭证 → 真实支付 BLOCKED_BY_EXTERNAL_CREDENTIAL。',
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
