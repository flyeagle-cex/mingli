/**
 * GET /api/admin/payments/overview(§75)—— 支付概览(不含虚假 Revenue;沙箱明确标注 TEST MODE,§117)。
 */
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { orderCounts } from '@/server/payments/orders';
import { membershipCounts } from '@/server/payments/memberships';
import { refundCounts } from '@/server/payments/refunds';
import { paymentConfig } from '@/server/payments/alipay-provider';
import { getSqlDriver } from '@/server/db/sql-driver';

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
  const events = await getSqlDriver().query(
    "SELECT count(*) FILTER (WHERE signature_status='INVALID')::int AS invalid_sig, count(*) FILTER (WHERE processing_status='FAILED_PERMANENT')::int AS failed FROM payment_events",
  );
  const e = events[0] as Record<string, unknown>;
  const cfg = paymentConfig();
  return NextResponse.json({
    testMode: cfg.mode === 'sandbox',
    paymentEnabled: cfg.enabled,
    orders, memberships, refunds,
    webhook: { invalidSignatures: Number(e.invalid_sig), failedPermanent: Number(e.failed) },
    note: '金额为已确认支付事件的整数分合计口径;本阶段无真实商户凭证 → 真实支付 BLOCKED_BY_EXTERNAL_CREDENTIAL。',
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
