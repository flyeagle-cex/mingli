/**
 * POST /api/readings/meihua/[id]/interpret(Stage 6-G,§33/§40)— 公共 lifecycle;不重新起卦;timeout。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { interpretReading, getReading, PlatformErrorImpl, PlatformObserver } from '@fate-platform/interpretation-core';
import { withBoundedRetry } from '@fate-platform/interpretation-core';
import { meihuaRepo } from '../../_repo';
import { interpretLimiter, checkRateLimit } from '../../_limiter';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const reading = await getReading(meihuaRepo, id);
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
  const observer = new PlatformObserver();
  try {
    if (!(await checkRateLimit(interpretLimiter, req, 'interpret'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
    const updated = await withBoundedRetry(
      () => interpretReading({ reading, repository: meihuaRepo, question, mode, topic, observer, modelTimeoutMs: 60000 }),
      { retryable: true, maxRetries: 1 },
    );
    return NextResponse.json({ interpretation: updated.interpretation });
  } catch (e) {
    if (e instanceof PlatformErrorImpl) return NextResponse.json({ error: e.toJSON() }, { status: e.status });
    const err = new PlatformErrorImpl({ code: 'INTERPRETATION_FAILED', message: '解读暂不可用,卦象已保留。', status: 500 });
    return NextResponse.json({ error: err.toJSON() }, { status: 500 });
  }
}