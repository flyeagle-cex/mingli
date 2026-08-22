/**
 * GET /api/admin/payments/review/[id](§20)—— 人工审核详情:order/SKU 快照、支付事件、provider ids、
 * credit ledger、membership、refund 历史、audit、recovery attempts。
 */
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { getManualReviewDetail } from '@/server/payments/manual-reviews';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const { id } = await ctx.params;
  try {
    const detail = await getManualReviewDetail(id);
    return NextResponse.json(detail, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: (e as Error).message } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
}
