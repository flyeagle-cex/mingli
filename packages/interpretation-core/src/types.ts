/**
 * Stage 5-A 解释层类型(纯 TS)
 * BaziInterpretation 为 LLM 输出 Schema(结构化 JSON,plain text,无 HTML)。
 */
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';

export type InterpretationMode = 'simple' | 'detailed' | 'learning';

/** 解释分节:每节必须能追溯依据(chartRefs / knowledgeRefs) */
export interface InterpretationSection {
  key: string;
  title: string;
  content: string;
  /** 引用的盘面字段(如 fourPillars.day / fiveElements.wood / dayun.direction) */
  chartRefs: string[];
  /** 引用的知识 ID(必须 ⊆ KnowledgeContext.entries[].id) */
  knowledgeRefs: string[];
  /** 0-1,由引用覆盖率计算,非模型自报 */
  confidence?: number;
}

export interface BaziInterpretation {
  version: string;
  method: 'bazi';
  mode: InterpretationMode;
  summary: InterpretationSection;
  selfUnderstanding?: InterpretationSection;
  learningAndGrowth?: InterpretationSection;
  relationships?: InterpretationSection;
  /** 大运节:仅 dayun 存在时;语言必须非绝对(§6/§49) */
  currentCycle?: InterpretationSection;
  suggestions: InterpretationSection;
  limitations: string[];
  warnings: string[];
  metadata: InterpretationMetadata;
}

export interface InterpretationMetadata {
  model: string;
  provider: string;
  interpretationVersion: string;
  skillVersion: string;
  knowledgeVersion: string;
  schemaVersion: string;
  latencyMs: number;
  /** 内部检查结果(不直接给普通用户展示开发术语) */
  checks: {
    schemaValid: boolean;
    citationValid: boolean;
    chartRefsValid: boolean;
    safetyViolations: string[];
    unsupportedClaims: string[];
    evidenceCoverage: number;
  };
}

export interface PublicCitation {
  knowledgeId: string;
  title: string;
  sources: { name: string; license: string }[];
}

/** 用户可见引用(§69:展示来源名称/条目标题,不裸露内部 ID 为唯一显示) */
export interface InterpretationCitations {
  knowledge: PublicCitation[];
}

/** 解释请求(前端提交;服务器重建可信 chart/context,§14) */
export interface InterpretRequest {
  mode: InterpretationMode;
  input: Record<string, unknown>;
  question?: string;
}

export type { BaziChartData, FortuneChart, KnowledgeContext };
