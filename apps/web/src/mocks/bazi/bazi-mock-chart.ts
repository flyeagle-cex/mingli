/**
 * bazi-mock-chart — 八字 Mock 盘面(Stage 1-C Mock Infrastructure;Schema Review Gate 类型统一)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位,**不是真实八字排盘结果**。
 * 结构已迁移到正式 BaziChartData(Schema Review Gate 冻结),干支为占位值,
 * 防误导标记由 MOCK_ONLY / NOT_REAL_CALCULATION / calculationConfidence:0 / warnings / MockNotice 承担。
 *
 * 结构遵循 packages/schemas 冻结的 FortuneChart<BaziChartData> 契约。
 */

import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

/** Mock 占位四柱(值仅为占位,非真实计算;勿被误认为真实命盘) */
export const MOCK_PILLARS: BaziChartData['fourPillars'] = {
  year: { stem: '甲', branch: '子' },
  month: { stem: '乙', branch: '丑' },
  day: { stem: '丙', branch: '寅' },
  hour: { stem: '丁', branch: '卯' },
};

export function createBaziMockChart(
  input: FortuneChart['input'],
): FortuneChart<BaziChartData> {
  return {
    id: 'bazi-mock-chart-001',
    method: 'bazi',
    createdAt: new Date().toISOString(),

    input: {
      birthDate: input.birthDate,
      birthTime: input.birthTime,
      birthPlace: input.birthPlace,
      gender: input.gender,
      timezone: input.timezone,
      calendar: 'solar',
      useTrueSolarTime: input.useTrueSolarTime,
    },

    calendar: {
      source: 'MOCK_ONLY — 非真实历法计算',
    },

    chart: {
      fourPillars: MOCK_PILLARS,
      fiveElements: {
        distribution: { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 },
      },
      tenGods: ['正官', '偏印', '劫财', '食神'],
    },

    summary: {
      title: '八字 · Mock 盘面',
      keywords: ['mock', 'bazi', 'prototype'],
    },

    evidence: [
      {
        rule: 'MOCK_ONLY — 无真实规则依据',
        source: 'mock',
        confidence: 0,
      },
    ],

    warnings: [
      '该命盘为 Stage 1-C UI Prototype,不代表任何真实八字计算结果。',
      'MOCK_ONLY / NOT_REAL_CALCULATION',
    ],
  };
}
