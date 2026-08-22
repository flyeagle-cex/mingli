/**
 * POST /api/payments/webhook/alipay(§34-§45)—— 支付宝异步通知(唯一支付证据)。
 * 原始 body 验签 → 事件入账 → 校验矩阵 → 原子履约;重复/并发重放安全(三层幂等)。
 * 响应 'success'(支付宝规范);验签失败也返回 success 以免无限重试,但绝不履约(事件 FAILED_PERMANENT 可审计)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { processProviderNotification } from '@/server/payments/payment-events';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const raw = await req.text();
  const outcome = await processProviderNotification(raw);
  // 处理失败(retryable)→ 返回非 success 让支付宝重试(§88);其余返回 success(已记录,不再重试)
  const body = outcome.status === 'FAILED_RETRYABLE' ? 'fail' : 'success';
  return new NextResponse(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
