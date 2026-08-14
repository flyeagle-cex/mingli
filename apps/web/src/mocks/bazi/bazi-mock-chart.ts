/**
 * bazi-mock-chart — 八字 Mock 盘面(Stage 1-C Mock Infrastructure)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位,**不是真实八字排盘结果**。
 * 干支为显式 (MOCK) 占位,不得被误认为真实计算。
 *
 * 结构遵循 packages/schemas 冻结的 FortuneChart<T> 契约。
 */

import type { FortuneChart } from '@fate-platform/schemas';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

export interface BaziPillar {
  /** 天干(占位) */
  stem: string;
  /** 地支(占位) */
  branch: string;
}

export interface BaziMockChartData {
  /** 年柱 / 月柱 / 日柱 / 时柱(全部 MOCK) */
  pillars: {
    year: BaziPillar;
    month: BaziPillar;
    day: BaziPillar;
    hour: BaziPillar;
  };
  /** 五行分布(占位,非计算) */
  wuxing: Record<'wood' | 'fire' | 'earth' | 'metal' | 'water', string>;
  /** 十神(占位) */
  shishen: string[];
}

export const MOCK_PILLARS: BaziMockChartData['pillars'] = {
  year: { stem: '甲 (MOCK)', branch: '子 (MOCK)' },
  month: { stem: '乙 (MOCK)', branch: '丑 (MOCK)' },
  day: { stem: '丙 (MOCK)', branch: '寅 (MOCK)' },
  hour: { stem: '丁 (MOCK)', branch: '卯 (MOCK)' },
};

export function createBaziMockChart(input: FortuneChart['input']): FortuneChart<BaziMockChartData> {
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
    },

    calendar: {
      source: 'MOCK_ONLY — 非真实历法计算',
    },

    chart: {
      pillars: MOCK_PILLARS,
      wuxing: {
        wood: 'MOCK',
        fire: 'MOCK',
        earth: 'MOCK',
        metal: 'MOCK',
        water: 'MOCK',
      },
      shishen: ['MOCK', 'MOCK', 'MOCK', 'MOCK'],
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
