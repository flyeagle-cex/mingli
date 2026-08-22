/**
 * POST /api/admin/payments/refund/recover(§12.3/§20)—— 退款状态恢复(provider 退款成功 + 本地 crash 场景)。
 * 测试注入口同 recovery(§38)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { recoverRefund } from '@/server/payments/refunds';
import type { RefundQueryResult } from '@/server/payments/provider';
import { paymentOpsConfig } from '@/server/payments/config';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumePaymentRateLimitTestScaled('admin-refund-recover:' + admin.id, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const refundId = typeof b.refundId === 'string' ? b.refundId : '';
  if (!refundId) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'refundId 必填。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  const cfg = paymentOpsConfig();
  let override: RefundQueryResult | null = null;
  if (b.providerResult && typeof b.providerResult === 'object') {
    const pr = b.providerResult as Record<string, unknown>;
    if (!cfg.testHarness) {
      return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'providerResult 注入仅限 TEST_HARNESS。' } }, { status: 403, headers: { 'x-request-id': requestId } });
    }
    const statuses = ['SUCCEEDED', 'FAILED', 'PROCESSING', 'UNKNOWN'];
    const st = String(pr.status ?? '');
    if (!statuses.includes(st)) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'providerResult.status 非法。' } }, { status: 400, headers: { 'x-request-id': requestId } });
    }
    override = { status: st as RefundQueryResult['status'], providerRefundId: typeof pr.providerRefundId === 'string' ? pr.providerRefundId : null };
  }
  const result = await recoverRefund(refundId, { providerResultOverride: override });
  return NextResponse.json({ ok: true, refundId, outcome: result.outcome, detail: result.detail }, { headers: { 'x-request-id': requestId } });
}
