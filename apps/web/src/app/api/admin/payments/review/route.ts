/**
 * GET /api/admin/payments/review(§19/§20)—— 人工审核队列(过滤:reason/state/kind/order)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { listManualReviews } from '@/server/payments/manual-reviews';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const sp = req.nextUrl.searchParams;
  const status = sp.get('status');
  const reasonCode = sp.get('reason');
  const kind = sp.get('kind');
  const orderId = sp.get('orderId');
  const reviews = await listManualReviews({
    status: (status && ['OPEN', 'REVIEWING', 'RESOLVED', 'ESCALATED'].includes(status)) ? status as 'OPEN' | 'REVIEWING' | 'RESOLVED' | 'ESCALATED' : undefined,
    reasonCode: reasonCode ?? undefined,
    kind: kind ?? undefined,
    orderId: orderId ?? undefined,
    limit: 200,
  });
  return NextResponse.json({ reviews }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
