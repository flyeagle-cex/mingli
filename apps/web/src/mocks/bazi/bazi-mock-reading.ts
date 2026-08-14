/**
 * bazi-mock-reading — 八字 Mock Reading(Stage 1-C Mock Infrastructure)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位。盘面、证据、解读全部为占位内容,非真实排盘或 AI 解读。
 *
 * 结构遵循 packages/schemas 冻结的 Reading<BaziChartData> / Interpretation 契约。
 * (Schema Review Gate:类型已统一为正式 BaziChartData,标记全部保留。)
 */

import type { BaziChartData, Interpretation, Reading } from '@fate-platform/schemas';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

export const MOCK_INTERPRETATION_NOTE =
  '以下内容为界面演示文字,不代表真实命理分析。';

/**
 * Mock 解读(Stage 3-A:命盘已真实,解读仍为演示 — Calculator 真实 ≠ Interpretation 真实)
 * 命盘由真实 Calculator 提供;本函数只生成"演示解读",UI 必须明确标注。
 */
export function createMockBaziInterpretation(): Interpretation {
  return {
    headline: '(演示) 你的整体结构呈现出较强的目标驱动倾向。',
    overview:
      '(演示解读) 真实解读将在 AI 解读接入(Stage 5)后生成;当前为界面演示内容。',
    sections: [
      { key: 'core', title: '核心特征', summary: '(演示) 演示文字,仅用于展示版式。', evidence: ['mock'] },
      { key: 'study', title: '学习方式', summary: '(演示) 演示文字,仅用于展示版式。', evidence: ['mock'] },
      { key: 'relationship', title: '人际关系', summary: '(演示) 演示文字,仅用于展示版式。', evidence: ['mock'] },
      { key: 'career', title: '职业倾向', summary: '(演示) 演示文字,仅用于展示版式。', evidence: ['mock'] },
      { key: 'stage', title: '当前阶段', summary: '(演示) 演示文字,仅用于展示版式。', evidence: ['mock'] },
      { key: 'actions', title: '行动建议', summary: '(演示) 演示文字,仅用于展示版式。', evidence: ['mock'] },
    ],
    actions: ['(演示) 等待 AI 解读接入'],
    cautions: ['本结果仅用于文化探索与娱乐,不代替专业意见。'],
    followUpQuestions: ['学习', '职业', '人际关系', '当前阶段', '详细解释'],
  };
}

export function createBaziMockReading(
  chart: BaziChartData,
  chartId: string,
): Reading<BaziChartData> {
  return {
    id: 'bazi-mock-reading-001',
    method: 'bazi',
    chartId,
    createdAt: new Date().toISOString(),

    chart,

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
        '(MOCK) 这是占位解读,不代表任何真实八字分析。真实解读将在 Calculator 与 AI 解读接入后生成。',
      sections: [
        {
          key: 'core',
          title: '核心特征',
          summary: '(MOCK) 演示文字,仅用于展示版式。',
          evidence: ['mock'],
        },
        {
          key: 'study',
          title: '学习方式',
          summary: '(MOCK) 演示文字,仅用于展示版式。',
          evidence: ['mock'],
        },
        {
          key: 'relationship',
          title: '人际关系',
          summary: '(MOCK) 演示文字,仅用于展示版式。',
          evidence: ['mock'],
        },
        {
          key: 'career',
          title: '职业倾向',
          summary: '(MOCK) 演示文字,仅用于展示版式。',
          evidence: ['mock'],
        },
        {
          key: 'stage',
          title: '当前阶段',
          summary: '(MOCK) 演示文字,仅用于展示版式。',
          evidence: ['mock'],
        },
        {
          key: 'actions',
          title: '行动建议',
          summary: '(MOCK) 演示文字,仅用于展示版式。',
          evidence: ['mock'],
        },
      ],
      actions: ['(MOCK) 等待真实排盘接入'],
      cautions: ['本结果仅用于文化探索与娱乐,不代替专业意见。'],
      followUpQuestions: ['学习', '职业', '人际关系', '当前阶段', '详细解释'],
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
}