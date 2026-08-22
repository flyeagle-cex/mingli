/**
 * POST /api/admin/payments/refund(§56/§59)—— admin-only 退款;理由必填(审计,§131)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { requestRefund } from '@/server/payments/refunds';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const orderId = typeof b.orderId === 'string' ? b.orderId : '';
  const reason = typeof b.reason === 'string' ? b.reason.trim().slice(0, 200) : '';
  if (!orderId || !reason) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'orderId / reason 必填。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  try {
    const outcome = await requestRefund({ orderId, adminUserId: admin.id, reason });
    return NextResponse.json({ ok: true, refundId: outcome.refundId, refundStatus: outcome.refundStatus, economicReversal: outcome.economicReversal, providerRefund: outcome.providerRefund }, { headers: { 'x-request-id': requestId } });
  } catch (e) {
    return NextResponse.json({ error: { code: 'REFUND_REJECTED', message: (e as Error).message } }, { status: 409, headers: { 'x-request-id': requestId } });
  }
}
