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
import {
  resolveChineseLocation,
  type ResolvedChineseLocation,
} from '@fate-platform/method-core';
import { createLimiter, checkRateLimit } from './_limiter';
import { liurenRepo } from './_repo';

import { recordReadingCreated } from '@/server/owner';

export const runtime = 'nodejs';

const repo = liurenRepo;

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim().slice(0, 200) : undefined;
  const input = { ...record } as Record<string, unknown>;
  delete input.question;
  // Stage 6-I:中文城市输入(§15-18)。city 优先解析;未匹配 → 显式报错,绝不静默回退上海(§14)。
  const cityRaw = typeof record.city === 'string' && record.city.trim() ? record.city.trim() : undefined;
  let location: ResolvedChineseLocation | null | undefined;
  if (cityRaw) {
    location = resolveChineseLocation(cityRaw) ?? undefined;
    if (!location) {
      // 复用平台冻结错误码(不扩展 platform core);城市错误 = VALIDATION_ERROR + 中文 message
      const err = new PlatformErrorImpl({
        code: 'VALIDATION_ERROR',
        message: '未找到该城市,请检查名称(如:南京、北京、昆明)',
        status: 400,
      });
      return NextResponse.json({ error: err.toJSON() }, { status: 400 });
    }
    // 不覆盖 timezone:冲突场景交由 validateLiurenInput 生成 city 优先 warning
    // (normalize 内部以 city 解析的 timezone 为准;§26 中国大陆统一 Asia/Shanghai)
    input.city = cityRaw;
  }
  const observer = new PlatformObserver();
  try {
    if (!(await checkRateLimit(createLimiter, req, 'create'))) {
      return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁,请稍后重试。', retryable: true } }, { status: 429 });
    }
    const reading = await createReading({ methodId: 'liuren', input, repository: repo, observer, question });
        await recordReadingCreated('liuren', reading);
return NextResponse.json({
      readingId: reading.readingId,
      chartId: reading.chartId,
      method: reading.methodId,
      chart: reading.chart,
      features: reading.features,
      evidence: reading.verification as Record<string, unknown>,
      interpretation: reading.interpretation,
      location: location ?? null,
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
    // Stage 6-I:透出字段级中文校验消息(如"未找到该城市…"/"非法 IANA 时区…")
    const fields = ((e as { errors?: Array<{ field?: string; code?: string; message?: string }> }).errors ?? []);
    const message = fields.length > 0
      ? fields.map((x) => x.message).filter(Boolean).join(';')
      : '输入校验失败,请检查日期时间。';
    const err = new PlatformErrorImpl({ code: 'VALIDATION_ERROR', message, status: 400 });
    return NextResponse.json({ error: err.toJSON() }, { status: 400 });
  }
  if (msg.includes('DEEPSEEK_API_KEY')) {
    const err = new PlatformErrorImpl({ code: 'MODEL_PROVIDER_ERROR', message: '模型服务未配置。', status: 502, retryable: true });
    return NextResponse.json({ error: err.toJSON() }, { status: 502 });
  }
  const err = new PlatformErrorImpl({ code: 'INTERNAL_ERROR', message: '内部错误。', details: { hint: msg.slice(0, 100) } });
  return NextResponse.json({ error: err.toJSON() }, { status: 500 });
}