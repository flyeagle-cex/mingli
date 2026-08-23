/**
 * POST /api/readings/liuren/[id]/interpret(Stage 6-E,§19/§28)— 公共 lifecycle;不起课;timeout。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { interpretReading, getReading, PlatformErrorImpl, type PlatformReadingRecord } from '@fate-platform/interpretation-core';
import { withBoundedRetry } from '@fate-platform/interpretation-core';
import { liurenRepo } from '../../_repo';
import { interpretLimiter, checkRateLimit } from '../../_limiter';
import { randomUUID } from 'node:crypto';
import { currentUser, anonId } from '@/server/auth';
import { trackEvent } from '@/server/ops';
import { runMetered } from '@/server/economy/metering';
import { anonymousIdentity } from '@/server/economy/usage-service';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const reading = await getReading(liurenRepo, id);
  if (!reading) {
    const err = new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在。', status: 404 });
    return NextResponse.json({ error: err.toJSON() }, { status: 404 });
  }
  let body: unknown;
  try { body = await req.json(); } catch { body = {}; }
  const record = (body ?? {}) as Record<string, unknown>;
  const mode = (record.mode === 'standard' || record.mode === 'deep' || record.mode === 'detailed' || record.mode === 'learning') ? record.mode : 'concise';
  const topic = typeof record.topic === 'string' && record.topic.length > 0 ? record.topic : undefined;
  const question = typeof record.question === 'string' ? record.question : undefined;
  const user = await currentUser();
  const anon = await anonId();
  const identity = user ? { userId: user.id, anon: false } : anonymousIdentity(anon);
  const requestId = req.headers.get('x-request-id') ?? 'req-' + randomUUID();
  const idemKey = req.headers.get('idempotency-key') ?? 'auto-' + randomUUID();
  try {
    if (!(await checkRateLimit(interpretLimiter, req, 'interpret'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
    const outcome = await runMetered<PlatformReadingRecord>({
      identity, product: 'READING_STANDARD', method: 'liuren', readingId: id, requestId, idempotencyKey: idemKey,
      replayResult: async () => (await getReading(liurenRepo, id)) ?? null,
      execute: (observer) => withBoundedRetry(
        () => interpretReading({ reading, repository: liurenRepo, question, mode, topic, observer, modelTimeoutMs: 60000 }),
        { retryable: true, maxRetries: 1 },
      ),
      failureCode: (e) => (e instanceof PlatformErrorImpl ? e.code : 'INTERPRETATION_FAILED'),
    });
    if (!outcome.ok) {
      if (outcome.economyCode === 'INSUFFICIENT_QUOTA' || outcome.economyCode === 'INSUFFICIENT_CREDITS') {
        return NextResponse.json({ error: { code: outcome.economyCode, message: '使用额度不足,请明天再试或联系管理员。' } }, { status: 402 });
      }
      return NextResponse.json({ error: { code: outcome.economyCode, message: '该次使用正在处理中,请勿重复提交。' } }, { status: 409 });
    }
    // Stage 8-G.20(§72):解读成功漏斗事件(隐私 payload:仅事件名与方法)
    trackEvent({ event: 'interpretation_success', method: 'liuren', userId: user?.id ?? null, anonId: user ? null : anon });
    return NextResponse.json({ interpretation: outcome.result.interpretation, usageReplay: outcome.replay });
  } catch (e) {
    if (e instanceof PlatformErrorImpl) return NextResponse.json({ error: e.toJSON() }, { status: e.status });
    const err = new PlatformErrorImpl({ code: 'INTERPRETATION_FAILED', message: '解读暂不可用,课盘已保留。', status: 500 });
    return NextResponse.json({ error: err.toJSON() }, { status: 500 });
  }
}