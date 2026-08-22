/**
 * POST /api/payments/webhook/alipay(§34-§45;Stage 8-E 加固 §25/§26)—— 支付宝异步通知(唯一支付证据)。
 * 8-E 加固:body 大小限制 / content-type 处理 / 指标(收到/超限/无效签名/重复)/ 安全解析 / 未预期事件拒绝。
 * 原始 body 验签 → 事件入账 → 归一化事件分流 → 校验矩阵 → 原子履约;重复/并发重放安全(三层幂等)。
 * 响应 'success'(支付宝规范);验签失败也返回 success 以免无限重试,但绝不履约(事件 FAILED_PERMANENT 可审计)。
 * 注:PAYMENT_ENABLED=false 不影响 webhook 处理(用户已付款的订单必须履约;结账关闭只影响新订单 —— 见 PRODUCTION_PAYMENT_RUNBOOK.md)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { processProviderNotification } from '@/server/payments/payment-events';
import { paymentOpsConfig } from '@/server/payments/config';
import { incrMetric, recordDuration } from '@/server/payments/metrics';
import { paymentLog } from '@/server/payments/log';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const t0 = Date.now();
  const cfg = paymentOpsConfig();
  await incrMetric('webhooks_received_total', 1);
  // webhook 滥用边界(§25/§26):软观测 —— 不硬阻断(provider 合法重试风暴必须可到达);
  // 真正防护 = 大小限制 + RSA2 验签 + 事件幂等;超阈值 → 指标 + 日志告警(见 PAYMENT_SECURITY_HARDENING.md)
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const burst = await consumePaymentRateLimitTestScaled('webhook:ip:' + ip, 2000, 60_000);
  if (!burst.allowed) {
    await incrMetric('webhooks_burst_total', 1);
    paymentLog('webhook_burst_observed', { ip, note: '软边界:不阻断,仅观测' });
  }
  // content-type 处理(§25):支付宝 notify 为 form-urlencoded;宽松兼容 text/plain 与缺失(某些网关实现不带)
  const ct = req.headers.get('content-type') ?? '';
  if (ct && !ct.includes('application/x-www-form-urlencoded') && !ct.includes('text/plain')) {
    paymentLog('webhook_bad_content_type', { contentType: ct });
    return new NextResponse('fail', { status: 415, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  // 大小限制(§25):先看 content-length,读后复核
  const cl = Number(req.headers.get('content-length') ?? '0');
  if (cl > cfg.webhookMaxBytes) {
    await incrMetric('webhooks_oversized_total', 1);
    paymentLog('webhook_oversized', { declared: cl, max: cfg.webhookMaxBytes });
    return new NextResponse('fail', { status: 413, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  let raw: string;
  try {
    raw = await req.text();
  } catch {
    await incrMetric('webhooks_malformed_total', 1);
    return new NextResponse('fail', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  if (raw.length > cfg.webhookMaxBytes) {
    await incrMetric('webhooks_oversized_total', 1);
    paymentLog('webhook_oversized_after_read', { actual: raw.length, max: cfg.webhookMaxBytes });
    return new NextResponse('fail', { status: 413, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const outcome = await processProviderNotification(raw);
  await recordDuration('webhook_processing', Date.now() - t0);
  // 处理失败(retryable)→ 返回非 success 让支付宝重试(§88);其余返回 success(已记录,不再重试)
  const body = outcome.status === 'FAILED_RETRYABLE' ? 'fail' : 'success';
  return new NextResponse(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
