/**
 * GET /api/admin/commercial/user?id=(Stage 8-C.13,§61)—— 管理员查看某用户经济概况(审计)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { getPlanOfUser, listUsage } from '@/server/economy/usage-service';
import { getAccount, listLedger } from '@/server/economy/credit-service';
import { userStore } from '@/server/stores';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const target = await userStore.get(id);
  if (!target) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: '用户不存在。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  const planId = await getPlanOfUser(id);
  const account = await getAccount(id);
  const usage = await listUsage(id, 50);
  const ledger = await listLedger(id, 50);
  return NextResponse.json({
    user: { id: target.id, email: target.email, role: target.role },
    planId,
    creditBalance: account.balance,
    usage: usage.map((u) => ({ id: u.id, product: u.product, method: u.method, status: u.status, quotaUsed: u.quotaUsed, creditsReserved: u.creditsReserved, reservedAt: u.reservedAt, failureCode: u.failureCode })),
    ledger: ledger.map((l) => ({ id: l.id, entryType: l.entryType, amount: l.amount, balanceAfter: l.balanceAfter, reason: l.reason, actorUserId: l.actorUserId, createdAt: l.createdAt })),
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
