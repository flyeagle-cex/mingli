/**
 * POST /api/calculators/bazi — 八字确定性排盘(Stage 3-A)
 *
 * 职责:
 * - 服务端调用 @fate-platform/method-core 的 bazi Calculator(Calculator 不进入浏览器 bundle);
 * - 输入严格校验(非法日期/时间/时区/真太阳时 true 均拒绝);
 * - 返回 { provider, chart: FortuneChart<BaziChartData> }。
 *
 * Provider 切换(简单环境变量,非插件系统):
 * - BAZI_CALCULATOR_MODE=real(默认):真实 lunar-javascript 计算;
 * - BAZI_CALCULATOR_MODE=mock:返回 Mock 盘面(保留 MOCK 标记,仅开发/测试用)。
 *
 * 隐私:不持久化、不上传第三方、不输出日志。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  ValidationError,
  calculateBaziFortuneChart,
} from '@fate-platform/method-core';
import type { FortuneChart } from '@fate-platform/schemas';
import type { BaziChartData } from '@fate-platform/schemas';
import { createBaziMockChart } from '@/mocks/bazi/bazi-mock-chart';

export const runtime = 'nodejs';

export type BaziApiResponse =
  | { provider: 'real' | 'mock'; chart: FortuneChart<BaziChartData> }
  | { error: { code: string; message: string; fields?: unknown } };

function resolveMode(): 'real' | 'mock' {
  return process.env.BAZI_CALCULATOR_MODE === 'mock' ? 'mock' : 'real';
}

export async function POST(req: NextRequest): Promise<NextResponse<BaziApiResponse>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } },
      { status: 400 },
    );
  }

  const mode = resolveMode();

  try {
    if (mode === 'mock') {
      const record = (body ?? {}) as Record<string, unknown>;
      const mockChart = createBaziMockChart({
        birthDate: typeof record.birthDate === 'string' ? record.birthDate : undefined,
        birthTime: typeof record.birthTime === 'string' ? record.birthTime : undefined,
        birthPlace: typeof record.birthPlace === 'string' ? record.birthPlace : undefined,
        gender: record.gender as 'male' | 'female' | 'other' | undefined,
        timezone: typeof record.timezone === 'string' ? record.timezone : undefined,
      });
      return NextResponse.json({ provider: 'mock', chart: mockChart });
    }

    const chart = calculateBaziFortuneChart(body);
    return NextResponse.json({ provider: 'real', chart });
  } catch (err) {
    if (err instanceof ValidationError) {
      const message =
        err.errors.map((e) => e.message).join('; ') || '输入校验失败。';
      return NextResponse.json(
        { error: { code: 'validation', message, fields: err.errors } },
        { status: 400 },
      );
    }
    // 计算/内部错误:不向 UI 泄漏 stack trace 与内部对象(§56/§57)
    const message = err instanceof Error ? err.message : '排盘失败。';
    return NextResponse.json(
      { error: { code: 'calculation', message: `排盘失败:${message}` } },
      { status: 500 },
    );
  }
}
