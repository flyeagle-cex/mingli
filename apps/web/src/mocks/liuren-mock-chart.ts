/**
 * liuren-mock-chart — 大六壬 Mock 盘面(Stage 1-A Mock Infrastructure)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位,**不是真实大六壬排盘结果**。
 * 真实排盘由 Stage 2 Calculator 产出(当前 mingyu 仅为 blueprint 候选,未验证)。
 *
 * 结构遵循 packages/schemas 冻结的 FortuneChart<T> 契约,不发明第二套 UI-only Schema。
 */

import type { FortuneChart } from '@fate-platform/schemas';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

export interface LiurenMockChartData {
  /** 月将(占位:非真实计算) */
  monthJiang: string;
  /** 日干支(占位) */
  dayGanzhi: string;
  /** 四课(占位) */
  fourKe: string[];
  /** 三传(占位) */
  sanChuan: string[];
  /** 天地盘(占位) */
  pan: Record<string, string>;
}

export const liurenMockChart: FortuneChart<LiurenMockChartData> = {
  id: 'liuren-mock-chart-001',
  method: 'liuren',
  createdAt: '2026-08-14T12:00:00.000Z',

  input: {
    question: 'Mock:如何规划接下来的学习?',
    timezone: 'Asia/Shanghai',
    extra: { mock: true },
  },

  calendar: {
    source: 'MOCK_ONLY — 非真实历法计算',
  },

  chart: {
    monthJiang: '未(MOCK)',
    dayGanzhi: '丙申日(MOCK)',
    fourKe: ['(MOCK)', '(MOCK)', '(MOCK)', '(MOCK)'],
    sanChuan: ['(MOCK)', '(MOCK)', '(MOCK)'],
    pan: { '天地盘': '(MOCK)' },
  },

  summary: {
    title: '大六壬 · Mock 盘面',
    keywords: ['mock', 'liuren'],
  },

  evidence: [
    {
      rule: 'MOCK_ONLY — 无真实规则依据',
      source: 'mock',
      confidence: 0,
    },
  ],

  warnings: [
    'MOCK_ONLY / NOT_REAL_CALCULATION — 本盘面为 UI 原型占位,非真实排盘结果',
  ],
};
