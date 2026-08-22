/**
 * POST /api/payments/checkout(§29/§30)—— 服务端定价;客户端只提交 SKU(§19)。
 * 幂等:Idempotency-Key(§30);PAYMENT_ENABLED=false → 结账关闭(§115)。
 * Stage 8-E:DB-backed 限流(§26)+ 指标(payments_created_total/时长)+ correlation(§23)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { currentUser } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { paymentConfig } from '@/server/payments/alipay-provider';
import { createOrder, getOrder } from '@/server/payments/orders';
import { getProduct } from '@/server/payments/catalog';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';
import { incrMetric, recordDuration } from '@/server/payments/metrics';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const t0 = Date.now();
  const requestId = req.headers.get('x-request-id') ?? newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录后再购买。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  // §26:结账创建限流(DB-backed;per-user + per-ip)
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const rlUser = await consumePaymentRateLimitTestScaled('checkout:u:' + user.id, 30, 60_000);
  const rlIp = await consumePaymentRateLimitTestScaled('checkout:ip:' + ip, 60, 60_000);
  if (!rlUser.allowed || !rlIp.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后再试。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const sku = typeof b.sku === 'string' ? b.sku : '';
  const product = await getProduct(sku);
  if (!product) {
    return NextResponse.json({ error: { code: 'SKU_NOT_FOUND', message: '商品不存在。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  const idemKey = req.headers.get('idempotency-key') ?? 'auto-' + randomUUID();
  const order = await createOrder({ userId: user.id, sku, requestId, idempotencyKey: idemKey });
  await incrMetric('payments_created_total', 1);
  await recordDuration('checkout_create', Date.now() - t0);
  const cfg = paymentConfig();
  if (!cfg.enabled) {
    return NextResponse.json({ order: orderSummary(order), checkout: { status: 'PAYMENT_DISABLED', message: '支付功能未启用(PAYMENT_ENABLED=false)。' }, testMode: cfg.mode === 'sandbox' }, { headers: { 'x-request-id': requestId } });
  }
  // 真实收银台创建:凭证缺失 → BLOCKED_BY_EXTERNAL_CREDENTIAL(§13);订单保持 CREATED 可重试(§98)
  return NextResponse.json({
    order: orderSummary(order),
    checkout: { status: 'BLOCKED_BY_EXTERNAL_CREDENTIAL', message: '支付渠道未配置商户凭证;订单已创建,可稍后重试。' },
    testMode: cfg.mode === 'sandbox',
  }, { headers: { 'x-request-id': requestId } });
}

function orderSummary(o: Awaited<ReturnType<typeof getOrder>>) {
  return {
    id: o?.id, sku: o?.sku, displayName: o?.displayName, amountMinor: o?.amountMinor, currency: o?.currency,
    status: o?.status, createdAt: o?.createdAt, benefit: o?.benefitSnapshot,
  };
}
