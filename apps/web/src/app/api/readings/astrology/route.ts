/**
 * POST /api/readings/astrology(Stage 6-C)— 迁移到公共 Reading Lifecycle(WP-B)
 * Route 只处理 HTTP/validation/serialization;业务在 service。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  createReading,
  retrieveAstrologyEvidence,
  createAstrologyKnowledgeBase,
  PlatformObserver,
  PlatformErrorImpl,
} from '@fate-platform/interpretation-core';
import { createLimiter, checkRateLimit } from './_limiter';
import { astrologyRepo } from './_repo';

import { recordReadingCreated } from '@/server/owner';

export const runtime = 'nodejs';

/** 共享持久化 repository(_repo.ts;§WP-A:create/read 同一实例,避免跨实例不可见) */
const repo = astrologyRepo;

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
    const reading = await createReading({ methodId: 'astrology', input, repository: repo, observer, question });
    // 客户端"为什么这么说"区块需要真实 evidence 数组(Stage 6-B 契约;6-C 迁移漂移修复)
    const chartData = (reading.chart as { chart: import('@fate-platform/schemas').AstrologyChartData }).chart;
    const features = reading.features as unknown as import('@fate-platform/schemas').AstrologyFeatureSet;
    const evidenceBundle = retrieveAstrologyEvidence(createAstrologyKnowledgeBase(), chartData, features);
        await recordReadingCreated('astrology', reading);
return NextResponse.json({
      readingId: reading.readingId,
      chartId: reading.chartId,
      method: reading.methodId,
      chart: reading.chart,
      features: reading.features,
      evidence: evidenceBundle.items,
      verification: reading.verification as Record<string, unknown>,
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
  // 映射已知 deterministic rejection(高纬等)为结构化错误
  if (e instanceof Error && e.name === 'ValidationError') {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '输入校验失败,请检查出生信息。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE')) {
    const err = new PlatformErrorImpl({ code: 'CALCULATION_REJECTED', message: '该纬度下 Placidus 宫位无法计算。', status: 422, details: { latitude: 'high' } });
    return NextResponse.json({ error: err.toJSON() }, { status: 422 });
  }
  if (msg.includes('DST_BOUNDARY')) {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '该本地时间在 DST 边界歧义或不存在。', status: 422 });
    return NextResponse.json({ error: err.toJSON() }, { status: 422 });
  }
  const err = new PlatformErrorImpl({ code: 'INTERNAL_ERROR', message: '内部错误。', details: { hint: msg.slice(0, 100) } });
  return NextResponse.json({ error: err.toJSON() }, { status: 500 });
}