/**
 * tarot(塔罗)Reading/Chart 数据类型 — Stage 6-F 冻结
 * Truth = Controlled Draw State(immutable;Draw Engine 决定,LLM 不参与抽牌)。
 */

import type { FortuneChart } from './fortune-chart.js';
import type { VerificationStatus } from './astrology-reading.js';

export type TarotArcana = 'major' | 'minor';
export type TarotSuit = 'wands' | 'cups' | 'swords' | 'pentacles';
export type TarotRank = 'ace' | 'two' | 'three' | 'four' | 'five' | 'six' | 'seven' | 'eight' | 'nine' | 'ten' | 'page' | 'knight' | 'queen' | 'king';
export type TarotOrientation = 'upright' | 'reversed';
export type TarotOrientationMode = 'upright-only' | 'upright-and-reversed';
export type TarotRandomnessSource = 'crypto' | 'seeded-test';

/** canonical card(§7) */
export interface TarotCard {
  cardId: string;
  canonicalName: string;
  arcana: TarotArcana;
  suit: TarotSuit | null;
  rank: TarotRank | null;
  number: number | null;
}

/** 牌阵 position */
export interface TarotSpreadPosition {
  positionId: string;
  label: string;
}

/** 牌阵定义(§9) */
export interface TarotSpread {
  spreadId: string;
  name: string;
  cardCount: number;
  positions: TarotSpreadPosition[];
  version: string;
}

/** 单张抽取(§10) */
export interface TarotDrawnCard {
  positionId: string;
  cardId: string;
  orientation: TarotOrientation;
  drawOrder: number;
}

/** Draw State = immutable Truth(§3/§14) */
export interface TarotDrawState {
  drawId: string;
  spreadId: string;
  spreadVersion: string;
  cards: TarotDrawnCard[];
  drawTimestamp: string;
  randomnessSource: TarotRandomnessSource;
  engineVersion: string;
}

/** 确定性 Derived Feature(§17;Feature Extractor 输出) */
export interface TarotFeatureSet {
  spread: { spreadId: string; cardCount: number };
  positionCards: Array<{ positionId: string; cardId: string; orientation: TarotOrientation }>;
  majorArcanaCount: number;
  minorArcanaCount: number;
  suitDistribution: Partial<Record<TarotSuit, number>>;
  orientationCounts: { upright: number; reversed: number };
  /** featureIds 白名单 */
  featureIds: string[];
}

/** 证据项(§20) */
export interface TarotEvidenceItem {
  ruleId: string;
  featureRef: string;
  content: string;
  sourceRef: string;
  confidence: 'high' | 'medium' | 'low';
  reviewStatus: string;
}

/** 解释分节(§24) */
export interface TarotInterpretationSection {
  key: string;
  title: string;
  content: string;
  featureIds: string[];
  ruleIds: string[];
  chartRefs: string[];
}

/** 引用 */
export interface TarotCitationRef {
  ruleId: string;
  source: string;
  title: string;
}

/** Tarot Interpretation(§23/§24) */
export interface TarotInterpretation {
  method: 'tarot';
  drawId: string;
  chartId: string;
  mode: 'concise' | 'detailed' | 'learning';
  summary: TarotInterpretationSection;
  positions: TarotInterpretationSection[];
  themeSection?: TarotInterpretationSection;
  limitations: string[];
  warnings: string[];
  sources: TarotCitationRef[];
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

/** Tarot Reading(§15) */
export interface TarotReading {
  method: 'tarot';
  engineVersion: string;
  schemaVersion: string;
  input: unknown;
  normalizedInput: unknown;
  chart: TarotDrawState;
  derived: TarotFeatureSet;
  warnings: string[];
  provenance: Array<{ kind: string; id: string; version?: string; description?: string }>;
  verification: Array<{ item: string; status: VerificationStatus; note?: string }>;
  interpretation?: TarotInterpretation;
}

/** Tarot 标准输出容器 */
export type TarotFortuneChart = FortuneChart<TarotDrawState>;