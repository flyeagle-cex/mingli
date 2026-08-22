/**
 * GET /api/account/orders(§53/§74)—— 本人订单(不含任何 Provider 密钥/原始 payload)。
 */
import { NextResponse } from 'next/server';
import { currentUser } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { listOrders } from '@/server/payments/orders';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const orders = await listOrders(user.id, 50);
  return NextResponse.json({
    orders: orders.map((o) => ({
      id: o.id, sku: o.sku, displayName: o.displayName, amountMinor: o.amountMinor, currency: o.currency,
      status: o.status, createdAt: o.createdAt, fulfilledAt: o.fulfilledAt, refundedAt: o.refundedAt, benefit: o.benefitSnapshot,
    })),
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
