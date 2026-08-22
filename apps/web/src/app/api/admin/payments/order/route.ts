/**
 * GET /api/admin/payments/order?id=(§77)—— admin 订单查询(经济元数据)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { getOrder } from '@/server/payments/orders';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const order = await getOrder(id);
  if (!order) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: '订单不存在。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  return NextResponse.json({
    order: {
      id: order.id, userId: order.userId, sku: order.sku, displayName: order.displayName,
      amountMinor: order.amountMinor, currency: order.currency, status: order.status,
      provider: order.provider, providerPaymentId: order.providerPaymentId,
      createdAt: order.createdAt, paidAt: order.paidAt, fulfilledAt: order.fulfilledAt, refundedAt: order.refundedAt,
    },
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
