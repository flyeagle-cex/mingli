/**
 * POST /api/readings/bazi(Stage 6-D,§21)— 公共 Reading Lifecycle(WP-B)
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
import { baziRepo } from './_repo';

import { recordReadingCreated } from '@/server/owner';

export const runtime = 'nodejs';

/** 共享持久化 repository(_repo.ts;create/read 同一实例) */
const repo = baziRepo;

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim().slice(0, 200) : undefined;
  const input = { ...record } as Record<string, unknown>;
  delete input.question;
  const observer = new PlatformObserver();
  try {
    if (!(await checkRateLimit(createLimiter, req, 'create'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
    const reading = await createReading({ methodId: 'bazi', input, repository: repo, observer, question });
        await recordReadingCreated('bazi', reading);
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
  // Calculator ValidationError(确定性)→ 400
  if (e instanceof Error && e.name === 'ValidationError') {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '输入校验失败,请检查出生信息。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('DEEPSEEK_API_KEY')) {
    const err = new PlatformErrorImpl({ code: 'MODEL_PROVIDER_ERROR', message: '模型服务未配置。', status: 502, retryable: true });
    return NextResponse.json({ error: err.toJSON() }, { status: 502 });
  }
  const err = new PlatformErrorImpl({ code: 'INTERNAL_ERROR', message: '内部错误。', details: { hint: msg.slice(0, 100) } });
  return NextResponse.json({ error: err.toJSON() }, { status: 500 });
}