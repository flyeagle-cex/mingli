/**
 * POST /api/readings/tarot(Stage 6-F,§31)— 公共 Reading Lifecycle(WP-B)
 * Create input:spreadId + orientationMode + question?;卡由 Draw Engine 决定(§31)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  createReading,
  PlatformObserver,
  PlatformErrorImpl,
} from '@fate-platform/interpretation-core';
import { createLimiter, checkRateLimit } from './_limiter';
import { tarotRepo } from './_repo';

import { recordReadingCreated } from '@/server/owner';

export const runtime = 'nodejs';

const repo = tarotRepo;

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  // 只允许 spreadId/orientationMode/question/seed(测试);不允许客户端指定牌(§31)
  const input: Record<string, unknown> = {};
  if (typeof record.spreadId === 'string' && record.spreadId) input.spreadId = record.spreadId;
  if (record.orientationMode === 'upright-only' || record.orientationMode === 'upright-and-reversed') input.orientationMode = record.orientationMode;
  if (typeof record.question === 'string' && record.question.trim()) input.question = record.question.trim().slice(0, 200);
  // seed 仅测试环境允许(生产不得固定随机)
  if (typeof record.seed === 'string' && record.seed && process.env.NODE_ENV !== 'production') input.seed = record.seed;
  const observer = new PlatformObserver();
  try {
    if (!(await checkRateLimit(createLimiter, req, 'create'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
    const reading = await createReading({ methodId: 'tarot', input, repository: repo, observer, question: input.question as string | undefined });
        await recordReadingCreated('tarot', reading);
return NextResponse.json({
      readingId: reading.readingId,
      chartId: reading.chartId,
      method: reading.methodId,
      chart: reading.chart,
      features: reading.features,
      evidence: reading.verification as Record<string, unknown>,
      interpretation: reading.interpretation,
      warnings: reading.warnings,
      versions: { engine: reading.engineVersion, schema: reading.schemaVersion },
    });
  } catch (e) {
    return errorResponse(e);
  }
}

async function errorResponse(e: unknown): Promise<NextResponse> {
  if (e instanceof PlatformErrorImpl) {
    return NextResponse.json({ error: e.toJSON() }, { status: e.status });
  }
  const msg = e instanceof Error ? e.message : '内部错误。';
  if (msg.includes('未知牌阵')) {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '未知牌阵。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('DEEPSEEK_API_KEY')) {
    const err = new PlatformErrorImpl({ code: 'MODEL_PROVIDER_ERROR', message: '模型服务未配置。', status: 502, retryable: true });
    return NextResponse.json({ error: err.toJSON() }, { status: 502 });
  }
  const err = new PlatformErrorImpl({ code: 'INTERNAL_ERROR', message: '内部错误。', details: { hint: msg.slice(0, 100) } });
  return NextResponse.json({ error: err.toJSON() }, { status: 500 });
}