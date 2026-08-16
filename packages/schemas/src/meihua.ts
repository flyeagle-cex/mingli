/**
 * meihua(梅花易数)Reading/Divination 数据类型 — Stage 6-G 冻结
 * Truth = Immutable Divination State(Divination Engine 确定性生成;LLM 不参与起卦)。
 */

import type { FortuneChart } from './fortune-chart.js';
import type { VerificationStatus } from './astrology-reading.js';

/** 五行 */
export type MeihuaElement = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

/** 八卦(§15) */
export interface MeihuaTrigram {
  trigramId: string;
  canonicalName: string;
  number: number;
  linePattern: number[];
  element: MeihuaElement;
  symbol: string;
}

/** 64 卦(§16) */
export interface MeihuaHexagram {
  hexagramId: string;
  number: number;
  canonicalName: string;
  upperTrigram: string;
  lowerTrigram: string;
  linePattern: number[];
}

/** 起卦模式(§8-9:只冻结有明确实现的模式) */
export type MeihuaDivinationModeId = 'number' | 'time';

/** Divination State = immutable Truth(§10/§22) */
export interface MeihuaDivinationState {
  divinationId: string;
  modeId: MeihuaDivinationModeId;
  upperTrigram: MeihuaTrigram;
  lowerTrigram: MeihuaTrigram;
  originalHexagram: MeihuaHexagram;
  movingLine: number;
  changedHexagram: MeihuaHexagram;
  mutualHexagram: MeihuaHexagram;
  bodyTrigram: MeihuaTrigram;
  useTrigram: MeihuaTrigram;
  engineVersion: string;
  timestamp: string;
}

/** 确定性 Derived Feature(§23/§24) */
export interface MeihuaFeatureSet {
  modeId: MeihuaDivinationModeId;
  upperTrigramId: string;
  lowerTrigramId: string;
  originalHexagramId: string;
  movingLine: number;
  changedHexagramId: string;
  mutualHexagramId: string;
  bodyTrigramId: string;
  useTrigramId: string;
  bodyElement: MeihuaElement;
  useElement: MeihuaElement;
  elementRelation: string;
  featureIds: string[];
}

/** 证据项(§29) */
export interface MeihuaEvidenceItem {
  ruleId: string;
  featureRef: string;
  content: string;
  sourceRef: string;
  confidence: 'high' | 'medium' | 'low';
  reviewStatus: string;
}

/** 解释分节(§33) */
export interface MeihuaInterpretationSection {
  key: string;
  title: string;
  content: string;
  featureIds: string[];
  ruleIds: string[];
  chartRefs: string[];
}

/** 引用 */
export interface MeihuaCitationRef {
  ruleId: string;
  source: string;
  title: string;
}

/** Meihua Interpretation(§32/§33) */
export interface MeihuaInterpretation {
  method: 'meihua';
  divinationId: string;
  chartId: string;
  mode: 'concise' | 'standard' | 'deep' | 'detailed' | 'learning';
  summary: MeihuaInterpretationSection;
  hexagramSection: MeihuaInterpretationSection;
  changeSection: MeihuaInterpretationSection;
  bodyUseSection?: MeihuaInterpretationSection;
  limitations: string[];
  /** Stage 6-K,§12/§32/§39:专题小节(按 Topic Contract 的 sections 输出) */
  topicSections?: MeihuaInterpretationSection[];
  warnings: string[];
  sources: MeihuaCitationRef[];
  metadata: {
    model: string;
    provider: string;
    skillVersion: string;
    knowledgeVersion: string;
    interpretationVersion: string;
    latencyMs: number;
    checks: { consistencyPass: boolean; citationPass: boolean };
  };
}

/** Meihua Reading(§21) */
export interface MeihuaReading {
  method: 'meihua';
  engineVersion: string;
  schemaVersion: string;
  input: unknown;
  normalizedInput: unknown;
  chart: MeihuaDivinationState;
  derived: MeihuaFeatureSet;
  warnings: string[];
  provenance: Array<{ kind: string; id: string; version?: string; description?: string }>;
  verification: Array<{ item: string; status: VerificationStatus; note?: string }>;
  interpretation?: MeihuaInterpretation;
}

/** Meihua 标准输出容器 */
export type MeihuaFortuneChart = FortuneChart<MeihuaDivinationState>;