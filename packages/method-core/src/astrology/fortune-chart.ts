/**
 * FortuneChart<AstrologyChartData> 组装(Stage 6-A Output Contract,§52/§97)
 * Calculator 唯一标准输出 = FortuneChart<AstrologyChartData>(与 Bazi 同构,ADR-009)。
 */
import { randomUUID } from 'node:crypto';
import type { AstrologyChartData, FortuneChart, AstrologyInput } from '@fate-platform/schemas';
import { ValidationError } from '../errors.js';
import { validateAstrologyInput, normalizeAstrologyInput } from './normalize-input.js';
import { calculateAstrologyChart } from './calculator.js';
import { buildAstrologyEvidence, buildAstrologyProvenance } from './evidence.js';

/** 统一入口:输入 → FortuneChart<AstrologyChartData>(校验失败抛 ValidationError) */
export function calculateAstrologyFortuneChart(input: unknown): FortuneChart<AstrologyChartData> {
  const validation = validateAstrologyInput(input);
  if (!validation.ok) {
    throw new ValidationError(validation.errors, validation.warnings);
  }
  const normalized = normalizeAstrologyInput(input);
  return buildAstrologyFortuneChart(normalized);
}

/** 由规范化输入组装(内部/测试复用;与 Adapter.calculateChart 同构) */
export function buildAstrologyFortuneChart(
  normalized: ReturnType<typeof normalizeAstrologyInput>,
): FortuneChart<AstrologyChartData> {
  const chart = calculateAstrologyChart(normalized);
  const evidence = buildAstrologyEvidence(chart);
  const provenance = buildAstrologyProvenance();
  const input: AstrologyInput = {
    birthDate: normalized.birthDate,
    birthTime: normalized.birthTime,
    timezone: normalized.timezone,
    latitude: normalized.latitude,
    longitude: normalized.longitude,
    birthPlaceLabel: normalized.birthPlaceLabel,
    houseSystem: normalized.houseSystem,
  };
  return {
    id: 'astrology-' + randomUUID(),
    method: 'astrology',
    createdAt: new Date().toISOString(),
    input,
    calendar: { utcInstant: chart.utcInstant, julianDay: chart.julianDay, localSiderealTime: chart.localSiderealTime, timezone: normalized.timezone },
    chart,
    summary: { title: 'Natal Chart', keywords: ['natal', 'placidus', 'tropical'] },
    evidence: evidence.entries.map((e) => ({ rule: e.rule, source: e.source })),
    warnings: [],
  };
}
