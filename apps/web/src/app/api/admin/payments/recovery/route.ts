/**
 * POST /api/admin/payments/recovery(§7/§8/§20)—— admin 触发单订单恢复(走正式 domain service)。
 * 测试注入口(§38):PAYMENT_TEST_HARNESS=1 且 sandbox 时允许注入 providerResult(测试恢复分支);
 * 生产路径绝不注入(provider 状态一律真实查询)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { recoverOrder } from '@/server/payments/recovery';
import type { ProviderQueryResult, ProviderQueryStatus } from '@/server/payments/recovery';
import { paymentOpsConfig } from '@/server/payments/config';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumePaymentRateLimitTestScaled('admin-recovery:' + admin.id, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const orderId = typeof b.orderId === 'string' ? b.orderId : '';
  if (!orderId) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'orderId 必填。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  const cfg = paymentOpsConfig();
  let override: ProviderQueryResult | null = null;
  if (b.providerResult && typeof b.providerResult === 'object') {
    const pr = b.providerResult as Record<string, unknown>;
    if (!cfg.testHarness) {
      return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'providerResult 注入仅限 TEST_HARNESS(PAYMENT_TEST_HARNESS=1 且 sandbox)。' } }, { status: 403, headers: { 'x-request-id': requestId } });
    }
    const statuses: ProviderQueryStatus[] = ['SUCCESS', 'FAILED', 'CLOSED', 'PENDING', 'UNKNOWN', 'UNAVAILABLE'];
    const st = String(pr.status ?? '');
    if (!statuses.includes(st as ProviderQueryStatus)) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'providerResult.status 非法。' } }, { status: 400, headers: { 'x-request-id': requestId } });
    }
    override = {
      status: st as ProviderQueryStatus,
      providerPaymentId: typeof pr.providerPaymentId === 'string' ? pr.providerPaymentId : null,
      amountMinor: typeof pr.amountMinor === 'number' ? pr.amountMinor : null,
      currency: typeof pr.currency === 'string' ? pr.currency : null,
    };
  }
  const result = await recoverOrder(orderId, { trigger: 'ADMIN', providerResultOverride: override });
  return NextResponse.json({ ok: true, orderId, outcome: result.outcome, detail: result.detail }, { headers: { 'x-request-id': requestId } });
}
