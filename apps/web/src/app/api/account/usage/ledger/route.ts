/**
 * GET /api/account/usage/ledger(Stage 8-C,§57)—— 本人账本(仅自己,IDOR 防护)。
 */
import { NextResponse } from 'next/server';
import { currentUser } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { listLedger } from '@/server/economy/credit-service';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const entries = await listLedger(user.id, 100);
  return NextResponse.json({
    ledger: entries.map((l) => ({ id: l.id, entryType: l.entryType, amount: l.amount, balanceAfter: l.balanceAfter, reason: l.reason, referenceId: l.referenceId, createdAt: l.createdAt })),
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
