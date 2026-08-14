/**
 * liuren-mock-reading — 大六壬 Mock Reading(Stage 1-A Mock Infrastructure)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位。盘面、证据、解释全部为占位内容,非真实排盘或 AI 解读。
 *
 * 结构遵循 packages/schemas 冻结的 Reading<T> / Interpretation 契约。
 */

import type { Reading } from '@fate-platform/schemas';
import type { LiurenMockChartData } from './liuren-mock-chart';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

export const liurenMockReading: Reading<LiurenMockChartData> = {
  id: 'liuren-mock-reading-001',
  method: 'liuren',
  chartId: 'liuren-mock-chart-001',
  createdAt: '2026-08-14T12:00:05.000Z',

  chart: {
    monthJiang: '未(MOCK)',
    dayGanzhi: '丙申日(MOCK)',
    fourKe: ['(MOCK)', '(MOCK)', '(MOCK)', '(MOCK)'],
    sanChuan: ['(MOCK)', '(MOCK)', '(MOCK)'],
    pan: { '天地盘': '(MOCK)' },
  },

  evidence: [
    {
      rule: 'MOCK_ONLY — 无真实规则依据',
      source: 'mock',
      confidence: 0,
    },
  ],

  interpretation: {
    headline: '(MOCK) 你的整体结构呈现出较强的目标驱动倾向。',
    overview:
      '(MOCK) 这是占位解读,不代表任何真实大六壬分析。真实解读将在 Calculator 与 AI 解读接入后生成。',
    sections: [
      {
        key: 'structure',
        title: '盘面结构',
        summary: '(MOCK) 四课三传为占位数据。',
        evidence: ['mock'],
      },
    ],
    actions: ['(MOCK) 等待真实排盘接入'],
    cautions: ['本结果仅用于文化探索与娱乐,不代替专业意见。'],
    followUpQuestions: ['(MOCK) 追问将在 Stage 1-C 接入'],
  },

  confidence: {
    calculationConfidence: 0,
    evidenceCoverage: 0,
    interpretationConfidence: 0,
  },

  versions: {
    engine: 'mock@0.0.0',
    skill: '0.0.0',
    knowledge: 'none',
    schema: 'reading@1',
  },

  warnings: [
    'MOCK_ONLY / NOT_REAL_CALCULATION — 本 Reading 为 UI 原型占位,非真实排盘与解读',
  ],
};
