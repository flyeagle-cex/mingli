/**
 * Reading / Interpretation Schema(Stage 0 冻结)
 * 要求模型输出结构化 JSON,前端只负责渲染。
 */

import type { MethodId } from './fortune-chart.js';

export interface InterpretationSection {
  key: string;
  title: string;
  summary: string;
  evidence: string[];
}

/** AI 输出 Schema(结构化 JSON) */
export interface Interpretation {
  headline: string;
  overview: string;
  sections: InterpretationSection[];
  actions: string[];
  cautions: string[];
  followUpQuestions: string[];
}

/** 三层结果:计算事实 / 规则证据 / AI 解释 */
export interface ReadingConfidence {
  calculationConfidence: number;
  evidenceCoverage: number;
  interpretationConfidence: number;
}

export interface Reading<T = unknown> {
  id: string;
  method: MethodId;
  chartId: string;
  createdAt: string;

  /** 第一层:计算事实(确定性) */
  chart: T;

  /** 第二层:规则证据 */
  evidence: FortuneChartEvidence[];

  /** 第三层:AI 解释 */
  interpretation?: Interpretation;

  /** 可信度状态(后台保存) */
  confidence?: ReadingConfidence;

  /** 版本信息 */
  versions?: {
    engine: string;
    skill: string;
    knowledge: string;
    schema: string;
  };

  warnings?: string[];
}

import type { FortuneChartEvidence } from './fortune-chart.js';
