/**
 * FortuneChart<BaziChartData> 组装(Stage 3-A Output Contract)
 * Calculator 唯一标准输出 = FortuneChart<BaziChartData>(ADR-009 §2.2)。
 */
import { randomUUID } from 'node:crypto';
import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';
import type { EvidenceBundle } from '../adapter.js';
import { ValidationError } from '../errors.js';
import { calculateBaziChart } from './calculator.js';
import { buildBaziEvidence } from './evidence.js';
import { normalizeBaziInput, validateBaziInput } from './normalize-input.js';
import type { BaziNormalizedInput } from './types.js';

function mapConfidence(c: 'high' | 'medium' | 'low'): number {
  if (c === 'high') return 1;
  if (c === 'medium') return 0.5;
  return 0.2;
}

/** 统一入口:输入 → FortuneChart<BaziChartData>(校验失败抛 ValidationError) */
export function calculateBaziFortuneChart(input: unknown): FortuneChart<BaziChartData> {
  const validation = validateBaziInput(input);
  if (!validation.ok) {
    throw new ValidationError(validation.errors, validation.warnings);
  }
  const normalized = normalizeBaziInput(input);
  return buildBaziFortuneChart(normalized);
}

/** 由已规范化输入组装(内部/测试复用;与 Adapter.calculateChart 同构) */
export function buildBaziFortuneChart(
  normalized: BaziNormalizedInput,
): FortuneChart<BaziChartData> {
  const result = calculateBaziChart(normalized);
  const evidence: EvidenceBundle = buildBaziEvidence({
    method: 'bazi',
    chart: result.chart,
    derived: { calendar: result.calendar },
    warnings: result.warnings,
    provenance: result.provenance,
  });

  return {
    id: `bazi-${randomUUID()}`,
    method: 'bazi',
    createdAt: new Date().toISOString(),
    input: {
      birthDate: normalized.birthDate,
      birthTime: normalized.birthTime,
      birthPlace: normalized.birthPlace,
      gender: normalized.gender,
      timezone: normalized.timezone,
      calendar: 'solar',
      useTrueSolarTime: normalized.useTrueSolarTime,
    },
    // FortuneChart.calendar 为宽松 Record;此处为强类型的确定性历法元数据
    calendar: result.calendar as unknown as Record<string, unknown>,
    chart: result.chart,
    summary: {
      title: '八字 · 排盘(Beta)',
      keywords: ['bazi', '四柱', '五行', '十神'],
    },
    evidence: evidence.entries.map((e) => ({
      rule: e.rule,
      source: e.source,
      confidence: mapConfidence(e.confidence),
    })),
    warnings: result.warnings,
  };
}