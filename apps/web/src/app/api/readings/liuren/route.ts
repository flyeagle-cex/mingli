/**
 * POST /api/readings/liuren(Stage 6-E,§28)— 公共 Reading Lifecycle(WP-B)
 * Route 只处理 HTTP/validation/serialization;业务在 service。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  createReading,
  PlatformObserver,
  PlatformErrorImpl,
} from '@fate-platform/interpretation-core';
import { createLimiter, checkRateLimit } from './_limiter';
import { liurenRepo } from './_repo';

export const runtime = 'nodejs';

const repo = liurenRepo;

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim().slice(0, 200) : undefined;
  const input = { ...record } as Record<string, unknown>;
  delete input.question;
  const observer = new PlatformObserver();
  try {
    checkRateLimit(createLimiter, req, 'create');
    const reading = await createReading({ methodId: 'liuren', input, repository: repo, observer, question });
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

export async function errorResponse(e: unknown): Promise<NextResponse> {
  if (e instanceof PlatformErrorImpl) {
    return NextResponse.json({ error: e.toJSON() }, { status: e.status });
  }
  const msg = e instanceof Error ? e.message : '内部错误。';
  if (e instanceof Error && e.name === 'ValidationError') {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '输入校验失败,请检查日期时间。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('DEEPSEEK_API_KEY')) {
    const err = new PlatformErrorImpl({ code: 'MODEL_PROVIDER_ERROR', message: '模型服务未配置。', status: 502, retryable: true });
    return NextResponse.json({ error: err.toJSON() }, { status: 502 });
  }
  const err = new PlatformErrorImpl({ code: 'INTERNAL_ERROR', message: '内部错误。', details: { hint: msg.slice(0, 100) } });
  return NextResponse.json({ error: err.toJSON() }, { status: 500 });
}