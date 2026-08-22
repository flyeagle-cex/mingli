/**
 * POST /api/readings/meihua(Stage 6-G,§40-41)— 公共 Reading Lifecycle(WP-B)
 * Create input:modeId + 对应字段(numberA/numberB/movingLine? 或 date/time)+ question?;
 * 卦由 Divination Engine 决定(§41:禁止自由文本让 LLM 猜数起卦)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  createReading,
  PlatformObserver,
  PlatformErrorImpl,
} from '@fate-platform/interpretation-core';
import { createLimiter, checkRateLimit } from './_limiter';
import { meihuaRepo } from './_repo';

import { recordReadingCreated } from '@/server/owner';

export const runtime = 'nodejs';

const repo = meihuaRepo;

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const input: Record<string, unknown> = {};
  const modeId = record.modeId ?? record.mode;
  if (modeId === 'number' || modeId === 'time') input.modeId = modeId;
  if (typeof record.numberA === 'number') input.numberA = record.numberA;
  if (typeof record.numberB === 'number') input.numberB = record.numberB;
  if (typeof record.movingLine === 'number') input.movingLine = record.movingLine;
  if (typeof record.date === 'string') input.date = record.date;
  if (typeof record.time === 'string') input.time = record.time;
  if (typeof record.timezone === 'string') input.timezone = record.timezone;
  if (typeof record.question === 'string' && record.question.trim()) input.question = record.question.trim().slice(0, 200);
  const observer = new PlatformObserver();
  try {
    if (!(await checkRateLimit(createLimiter, req, 'create'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
    const reading = await createReading({ methodId: 'meihua', input, repository: repo, observer, question: input.question as string | undefined });
        await recordReadingCreated('meihua', reading);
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
  if (e instanceof Error && e.name === 'ValidationError') {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: '输入校验失败,请检查起卦输入。', status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('未知起卦模式') || msg.includes('number 模式需要') || msg.includes('time 模式需要')) {
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message: msg.slice(0, 100), status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('DEEPSEEK_API_KEY')) {
    const err = new PlatformErrorImpl({ code: 'MODEL_PROVIDER_ERROR', message: '模型服务未配置。', status: 502, retryable: true });
    return NextResponse.json({ error: err.toJSON() }, { status: 502 });
  }
  const err = new PlatformErrorImpl({ code: 'INTERNAL_ERROR', message: '内部错误。', details: { hint: msg.slice(0, 100) } });
  return NextResponse.json({ error: err.toJSON() }, { status: 500 });
}