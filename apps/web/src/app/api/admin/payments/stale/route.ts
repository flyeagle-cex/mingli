/**
 * POST /api/admin/payments/stale(§9)—— admin 触发 stale 订单扫描恢复(阈值可配置,默认 PAYMENT_PENDING_STALE_MINUTES)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { recoverStaleOrders } from '@/server/payments/recovery';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumePaymentRateLimitTestScaled('admin-stale:' + admin.id, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { b = {}; }
  const staleMinutes = typeof b.staleMinutes === 'number' && b.staleMinutes > 0 ? Math.floor(b.staleMinutes) : undefined;
  const result = await recoverStaleOrders({ staleMinutes, trigger: 'MANUAL' });
  return NextResponse.json({ ok: true, ...result }, { headers: { 'x-request-id': requestId } });
}
