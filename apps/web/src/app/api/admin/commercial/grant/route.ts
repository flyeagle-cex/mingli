/**
 * POST /api/admin/commercial/grant(Stage 8-C.13,§50-§52)—— Admin 授信;必须走 ledger(审计)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { grantCredits } from '@/server/economy/credit-service';
import { userStore } from '@/server/stores';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const userId = typeof b.userId === 'string' ? b.userId : '';
  const amount = typeof b.amount === 'number' ? Math.trunc(b.amount) : 0;
  const reason = typeof b.reason === 'string' ? b.reason.trim().slice(0, 200) : '';
  if (!userId || amount <= 0 || amount > 1000000) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'userId / amount(1..1000000 整数)/ reason 必填。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  if (!reason) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '必须填写授信理由(审计要求,§51)。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  const target = await userStore.get(userId);
  if (!target) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: '用户不存在。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  const entry = await grantCredits({ userId, amount, reason, actorUserId: admin.id });
  return NextResponse.json({ ok: true, ledgerEntryId: entry.id, balanceAfter: entry.balanceAfter }, { headers: { 'x-request-id': requestId } });
}
