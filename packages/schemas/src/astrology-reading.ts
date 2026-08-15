/**
 * Astrology Reading / Interpretation Schema(Stage 6-B,Work Package B)
 * - verification enum 统一(§11/§30);
 * - AstrologyReading = FortuneChart<AstrologyChartData> + features + evidence + interpretation;
 * - UI / Skill / Knowledge / Chat 共用同一份结构化 chart(§11)。
 */
import type { FortuneChart, FortuneChartEvidence } from './fortune-chart.js';
import type { AstrologyChartData, AstroBody, ZodiacSign } from './astrology.js';

/** 统一 verification status 枚举(§11/§4) */
export type VerificationStatus = 'VERIFIED' | 'VERIFIED_DERIVED' | 'IMPLEMENTED' | 'UNVERIFIED' | 'REJECTED';

/** 行星记录(含 verification;§11) */
export interface AstrologyPlanetRecord {
  id: string;
  body: AstroBody;
  longitude: number;
  sign: ZodiacSign;
  signDegree: number;
  house: number;
  retrograde?: boolean;
  latitude?: number;
  speed?: number;
  verificationStatus: VerificationStatus;
}

/** 角度(ASC/MC;derived 字段不冒充独立 verified) */
export interface AstrologyAngleRecord {
  key: 'asc' | 'mc';
  longitude: number;
  sign: ZodiacSign;
  signDegree: number;
  verificationStatus: VerificationStatus;
}

/** 宫位记录 */
export interface AstrologyHouseRecord {
  houseNumber: number; // 1..12
  cuspLongitude: number;
  sign: ZodiacSign;
  signDegree: number;
  verificationStatus: VerificationStatus;
}

/** 相位记录(VERIFIED_DERIVED) */
export interface AstrologyAspectRecord {
  bodyA: AstroBody;
  bodyB: AstroBody;
  aspectType: string;
  orb: number;
  exactAngle: number;
  actualSeparation: number;
  verificationStatus: VerificationStatus;
}

/** 确定性 Feature(§12;Feature Extractor 输出) */
export interface AstrologyFeatureSet {
  sunSign: ZodiacSign;
  moonSign: ZodiacSign;
  ascSign: ZodiacSign;
  mcSign: ZodiacSign;
  planetSigns: Record<AstroBody, ZodiacSign>;
  planetHouses: Record<AstroBody, number>;
  majorAspects: AstrologyAspectRecord[];
  angularPlanets: AstroBody[];
  hemisphere: { east: number; west: number; north: number; south: number };
  elementBalance: Record<'fire' | 'earth' | 'air' | 'water', number>;
  modalityBalance: Record<'cardinal' | 'fixed' | 'mutable', number>;
  stelliumCandidate?: { sign: ZodiacSign; bodies: AstroBody[] };
}

/** 证据项(§16) */
export interface AstrologyEvidenceItem {
  ruleId: string;
  featureRef: string;
  content: string;
  sourceRef: string;
  confidence: 'high' | 'medium' | 'low';
  reviewStatus: string;
}

/** 解释分节(§18) */
export interface AstrologyInterpretationSection {
  key: string;
  title: string;
  content: string;
  featureIds: string[];
  ruleIds: string[];
  chartRefs: string[];
}

/** 引用 */
export interface AstrologyCitationRef {
  ruleId: string;
  source: string;
  title: string;
}

/** Astrology Interpretation(§18) */
export interface AstrologyInterpretation {
  method: 'astrology';
  chartId: string;
  mode: 'concise' | 'detailed' | 'learning';
  summary: AstrologyInterpretationSection;
  identity: AstrologyInterpretationSection[];
  emotions?: AstrologyInterpretationSection[];
  relationships?: AstrologyInterpretationSection[];
  actionStyle?: AstrologyInterpretationSection[];
  development?: AstrologyInterpretationSection[];
  aspects?: AstrologyInterpretationSection[];
  sources: AstrologyCitationRef[];
  limitations: string[];
  warnings: string[];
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

/** Astrology Reading 完整结构(§11/§23) */
export interface AstrologyReading {
  readingId: string;
  method: 'astrology';
  chartId: string;
  createdAt: string;
  input: Record<string, unknown>;
  chart: FortuneChart<AstrologyChartData>;
  features: AstrologyFeatureSet;
  evidence: AstrologyEvidenceItem[];
  interpretation?: AstrologyInterpretation;
  warnings: string[];
  versions: { engine: string; schema: string; skill: string; knowledge: string };
}

export type { FortuneChart, FortuneChartEvidence };