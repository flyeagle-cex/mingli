/**
 * FortuneChart<LiurenChartData> 组装(Stage 6-E Output Contract)
 * Calculator 唯一标准输出 = FortuneChart<LiurenChartData>。
 */
import { randomUUID } from 'node:crypto';
import type { FortuneChart } from '@fate-platform/schemas';
import { ValidationError } from '../errors.js';
import { calculateLiurenChart } from './calculator.js';
import { validateLiurenInput, normalizeLiurenInput } from './normalize-input.js';

/** 统一入口:输入 → FortuneChart<LiurenChartData>(校验失败抛 ValidationError) */
export function calculateLiurenFortuneChart(input: unknown): FortuneChart<import('@fate-platform/schemas').LiurenChartData> {
  const validation = validateLiurenInput(input);
  if (!validation.ok) {
    throw new ValidationError(validation.errors, validation.warnings);
  }
  const normalized = normalizeLiurenInput(input);
  const fc = buildLiurenFortuneChart(normalized);
  // Stage 6-I:validation warnings 透出到 API(如"未提供城市或时区…"/"已按城市…解析时区…")
  fc.warnings = [...(fc.warnings ?? []), ...validation.warnings];
  return fc;
}

/** 由规范化输入组装 */
export function buildLiurenFortuneChart(
  normalized: ReturnType<typeof normalizeLiurenInput>,
): FortuneChart<import('@fate-platform/schemas').LiurenChartData> {
  const result = calculateLiurenChart(normalized);
  return {
    id: 'liuren-' + randomUUID(),
    method: 'liuren',
    createdAt: new Date().toISOString(),
    input: {
      birthDate: normalized.date,
      birthTime: normalized.time,
      timezone: normalized.timezone,
      calendar: 'solar',
      question: normalized.question,
    },
    calendar: { date: normalized.date, time: normalized.time, timezone: normalized.timezone, engineVersion: 'liuren@0.1.0' },
    chart: result.chart,
    summary: { title: '大六壬 · 起课', keywords: ['liuren', '大六壬', '三传', '四课'] },
    evidence: [
      { rule: '天地盘/四课/三传/贵人/天将由确定性 Calculator 计算(liuren@0.1.0,《六壬大全》主流口径)' },
      { rule: '月将以最近中气定将;贵人昼夜按占时;布将顺逆为主流口径' },
    ],
    warnings: result.warnings,
  };
}
