/**
 * POST /api/readings/tarot/[id]/chat(Stage 6-F,§37)— 同一 readingId + drawId;query-aware evidence;不重新抽牌。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { chatWithReading, getReading, PlatformErrorImpl, type PlatformReadingRecord } from '@fate-platform/interpretation-core';
import { withBoundedRetry } from '@fate-platform/interpretation-core';
import { tarotRepo } from '../../_repo';
import { chatLimiter, checkRateLimit } from '../../_limiter';
import { randomUUID } from 'node:crypto';
import { currentUser, anonId } from '@/server/auth';
import { trackEvent } from '@/server/ops';
import { runMetered } from '@/server/economy/metering';
import { anonymousIdentity } from '@/server/economy/usage-service';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const reading = await getReading(tarotRepo, id);
  if (!reading) {
    const err = new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在。', status: 404 });
    return NextResponse.json({ error: err.toJSON() }, { status: 404 });
  }
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.message === 'string' ? record.message.trim() : '';
  if (!question) {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '缺少 message。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  const user = await currentUser();
  const anon = await anonId();
  const identity = user ? { userId: user.id, anon: false } : anonymousIdentity(anon);
  const requestId = req.headers.get('x-request-id') ?? 'req-' + randomUUID();
  const idemKey = req.headers.get('idempotency-key') ?? 'auto-' + randomUUID();
  if (!(await checkRateLimit(chatLimiter, req, 'chat'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
  await tarotRepo.appendChatMessage(reading.readingId, { messageId: 'msg-u-' + Date.now(), role: 'user', content: question, createdAt: new Date().toISOString() });
  try {
    const outcome = await runMetered<PlatformReadingRecord>({
      identity, product: 'CHAT_FOLLOWUP', method: 'tarot', readingId: id, requestId, idempotencyKey: idemKey,
      replayResult: async () => (await getReading(tarotRepo, id)) ?? null,
      execute: (observer) => withBoundedRetry(
        () => chatWithReading({ reading, repository: tarotRepo, question, observer, modelTimeoutMs: 60000 }),
        { retryable: true, maxRetries: 1 },
      ),
      failureCode: (e) => (e instanceof PlatformErrorImpl ? e.code : 'CHAT_FAILED'),
    });
    if (!outcome.ok) {
      if (outcome.economyCode === 'INSUFFICIENT_QUOTA' || outcome.economyCode === 'INSUFFICIENT_CREDITS') {
        return NextResponse.json({ error: { code: outcome.economyCode, message: '使用额度不足,请明天再试或联系管理员。' } }, { status: 402 });
      }
      return NextResponse.json({ error: { code: outcome.economyCode, message: '该次使用正在处理中,请勿重复提交。' } }, { status: 409 });
    }
    const updated = outcome.result;
    const last = updated.conversation[updated.conversation.length - 1];
    // Stage 8-G.20(§72):追问成功漏斗事件(隐私 payload:仅事件名与方法)
    trackEvent({ event: 'chat_followup', method: 'tarot', userId: user?.id ?? null, anonId: user ? null : anon });
    return NextResponse.json({ response: { message: last.content, evidenceRefs: last.evidenceRefs ?? [], featureIds: last.featureIds ?? [] }, usageReplay: outcome.replay });
  } catch (e) {
    if (e instanceof PlatformErrorImpl) return NextResponse.json({ error: e.toJSON() }, { status: e.status });
    const err = new PlatformErrorImpl({ code: 'INTERPRETATION_FAILED', message: '追问暂不可用,请重试。', status: 500 });
    return NextResponse.json({ error: err.toJSON() }, { status: 500 });
  }
}