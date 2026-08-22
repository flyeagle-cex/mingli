/**
 * POST /api/admin/payments/refund(§56/§59;Stage 8-E §12/§13)—— admin-only 退款;理由必填(审计,§131)。
 * 8-E:amountMinor(部分退款,可选;默认全额)/ Idempotency-Key(重放幂等)/ DB 限流(§26)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { requestRefund } from '@/server/payments/refunds';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumePaymentRateLimitTestScaled('admin-refund:' + admin.id, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const orderId = typeof b.orderId === 'string' ? b.orderId : '';
  const reason = typeof b.reason === 'string' ? b.reason.trim().slice(0, 200) : '';
  if (!orderId || !reason) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'orderId / reason 必填。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  const amountMinor = typeof b.amountMinor === 'number' && b.amountMinor > 0 ? Math.floor(b.amountMinor) : undefined;
  const idemKey = req.headers.get('idempotency-key') ?? undefined;
  try {
    const outcome = await requestRefund({ orderId, adminUserId: admin.id, reason, amountMinor, idempotencyKey: idemKey });
    return NextResponse.json({ ok: true, refundId: outcome.refundId, refundStatus: outcome.refundStatus, economicReversal: outcome.economicReversal, providerRefund: outcome.providerRefund }, { headers: { 'x-request-id': requestId } });
  } catch (e) {
    return NextResponse.json({ error: { code: 'REFUND_REJECTED', message: (e as Error).message } }, { status: 409, headers: { 'x-request-id': requestId } });
  }
}
