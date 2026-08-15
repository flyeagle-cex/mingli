/**
 * POST /api/calculators/astrology — Western Astrology 确定性 Natal Calculator(Stage 6-A,§55)
 *
 * 职责:
 * - 服务端调用 @fate-platform/method-core 的 astrology Calculator(不进入浏览器 bundle);
 * - 输入严格校验(非法 datetime/时区/坐标/DST 歧义或不存在均拒绝,§56);
 * - 返回 { provider: 'real', chart: FortuneChart<AstrologyChartData> }(§57);
 * - 禁止 LLM 参与任何数值(§2);第三方 ephemeris 对象不泄漏(§40/§57)。
 *
 * 隐私:不持久化、不上传第三方、不输出日志(§86)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ValidationError, calculateAstrologyFortuneChart } from '@fate-platform/method-core';
import type { FortuneChart } from '@fate-platform/schemas';
import type { AstrologyChartData } from '@fate-platform/schemas';

export const runtime = 'nodejs';

export type AstrologyApiResponse =
  | { provider: 'real'; chart: FortuneChart<AstrologyChartData> }
  | { error: { code: string; message: string; fields?: unknown } };

export async function POST(req: NextRequest): Promise<NextResponse<AstrologyApiResponse>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } }, { status: 400 });
  }

  try {
    const chart = calculateAstrologyFortuneChart(body);
    return NextResponse.json({ provider: 'real', chart });
  } catch (err) {
    if (err instanceof ValidationError) {
      const message = err.errors.map((e) => e.message).join('; ') || '输入校验失败。';
      const codes = err.errors.map((e) => e.code);
      const code = codes.includes('INVALID_DATETIME') ? 'INVALID_DATETIME'
        : codes.includes('INVALID_TIMEZONE') ? 'INVALID_TIMEZONE'
        : codes.includes('INVALID_COORDINATES') ? 'INVALID_COORDINATES'
        : 'validation';
      return NextResponse.json({ error: { code, message, fields: err.errors } }, { status: 400 });
    }
    // DST / 范围 / 高纬 / 引擎错误:映射到明确错误码(§58)
    const msg = err instanceof Error ? err.message : '排盘失败。';
    const map: Record<string, [string, number]> = {
      DST_BOUNDARY: ['DST_BOUNDARY', 422],
      AMBIGUOUS_LOCAL_TIME: ['AMBIGUOUS_LOCAL_TIME', 422],
      NONEXISTENT_LOCAL_TIME: ['NONEXISTENT_LOCAL_TIME', 422],
      UNSUPPORTED_DATE_RANGE: ['UNSUPPORTED_DATE_RANGE', 422],
      HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE: ['HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE', 422],
      INVALID_UTC_INSTANT: ['INVALID_DATETIME', 400],
    };
    for (const [key, [code, status]] of Object.entries(map)) {
      if (msg.includes(key)) {
        return NextResponse.json({ error: { code, message: msg.slice(0, 160) } }, { status });
      }
    }
    return NextResponse.json({ error: { code: 'calculation', message: '排盘失败。(' + msg.slice(0, 120) + ')' } }, { status: 500 });
  }
}
