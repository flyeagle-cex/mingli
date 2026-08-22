/**
 * POST /api/readings/meihua/[id]/chat(Stage 6-G,§45)— 同一 readingId + divinationId;query-aware evidence;不重新起卦。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { chatWithReading, getReading, PlatformErrorImpl, PlatformObserver } from '@fate-platform/interpretation-core';
import { withBoundedRetry } from '@fate-platform/interpretation-core';
import { meihuaRepo } from '../../_repo';
import { chatLimiter, checkRateLimit } from '../../_limiter';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const reading = await getReading(meihuaRepo, id);
  if (!reading) {
    const err = new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在。', status: 404 });
    return NextResponse.json({ error: err.toJSON() }, { status: 404 });
  }
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.message === 'string' ? record.message.trim() : '';
  const topic = typeof record.topic === 'string' && record.topic.length > 0 ? record.topic : undefined;
  if (!question) {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '缺少 message。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  const observer = new PlatformObserver();
  if (!(await checkRateLimit(chatLimiter, req, 'chat'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
  await meihuaRepo.appendChatMessage(reading.readingId, { messageId: 'msg-u-' + Date.now(), role: 'user', content: question, createdAt: new Date().toISOString() });
  try {
    const updated = await withBoundedRetry(
      () => chatWithReading({ reading, repository: meihuaRepo, question, topic, observer, modelTimeoutMs: 60000 }),
      { retryable: true, maxRetries: 1 },
    );
    const last = updated.conversation[updated.conversation.length - 1];
    return NextResponse.json({ response: { message: last.content, evidenceRefs: last.evidenceRefs ?? [], featureIds: last.featureIds ?? [] } });
  } catch (e) {
    if (e instanceof PlatformErrorImpl) return NextResponse.json({ error: e.toJSON() }, { status: e.status });
    const err = new PlatformErrorImpl({ code: 'INTERPRETATION_FAILED', message: '追问暂不可用,请重试。', status: 500 });
    return NextResponse.json({ error: err.toJSON() }, { status: 500 });
  }
}