/**
 * GET /api/account/billing(§72)—— 当前会员/到期时间/余额/订单摘要(用户视角)。
 */
import { NextResponse } from 'next/server';
import { currentUser } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { getPlanOfUser } from '@/server/economy/usage-service';
import { getAccount } from '@/server/economy/credit-service';
import { getActiveMembership } from '@/server/payments/memberships';
import { listOrders } from '@/server/payments/orders';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const membership = await getActiveMembership(user.id);
  const planId = await getPlanOfUser(user.id);
  const account = await getAccount(user.id);
  const orders = await listOrders(user.id, 20);
  return NextResponse.json({
    planId,
    membership: membership ? { planId: membership.planId, startedAt: membership.startedAt, endsAt: membership.endsAt, status: membership.status } : null,
    creditBalance: account.balance,
    orders: orders.slice(0, 10).map((o) => ({ id: o.id, sku: o.sku, displayName: o.displayName, amountMinor: o.amountMinor, currency: o.currency, status: o.status, createdAt: o.createdAt })),
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
