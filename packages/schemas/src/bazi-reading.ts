/**
 * Bazi Reading / Interpretation Schema(Stage 6-D,WP-B,§9)
 * - 三层严格分离:Chart Facts(Calculator)→ Deterministic Derived Features → AI Interpretation;
 * - 复用公共 VerificationStatus(§9:禁止为 Bazi 再造一套 VERIFIED/IMPLEMENTED 枚举);
 * - BaziReading = FortuneChart<BaziChartData> + derived features + evidence + interpretation;
 * - AI 文本绝不写入 Calculator Chart Truth(fourPillars 等只读)。
 */
import type { BaziChartData, BaziFourPillars, EarthlyBranch, HeavenlyStem, TenGod, WuxingElement } from './bazi.js';
import type { VerificationStatus } from './astrology-reading.js';

/** 确定性 Derived Feature(§10;Feature Extractor 输出;全部可追溯 featureId) */
export interface BaziFeatureSet {
  /** 日主(日干):四柱唯一事实 */
  dayMaster: {
    stem: HeavenlyStem;
    element: WuxingElement;
    yinYang: 'yang' | 'yin';
  };
  /** 四柱(镜像 Calculator,只读) */
  fourPillars: BaziFourPillars;
  /** 五行数量分布(天干×4 + 地支本气×4 = 8;Calculator 口径) */
  fiveElementCounts: Record<WuxingElement, number>;
  /** 五行有无 */
  elementPresence: WuxingElement[];
  /** 阴阳平衡(四柱天干阴阳计数;yang 为阳干数) */
  yinYangBalance: { yang: number; yin: number };
  /** 十神(四柱天干对日主;Calculator 口径:年/月/日/时) */
  tenGods: { year: TenGod; month: TenGod; day: TenGod; hour: TenGod };
  /** 月支(季节/月令上下文) */
  monthBranch: EarthlyBranch;
  /** 月支五行 */
  monthBranchElement: WuxingElement;
  /** 月令季节(寅卯辰=春,巳午未=夏,申酉戌=秋,亥子丑=冬) */
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  /** 大运存在性(确定性;方向与首步起点;不解释吉凶) */
  dayun?: {
    direction: 'forward' | 'backward';
    startAge: number;
    cycleCount: number;
  };
  /** featureIds 白名单(§10:Interpretation 只能引用合法 featureIds) */
  featureIds: string[];
}

/** 证据项(§12;WP-E 输出) */
export interface BaziEvidenceItem {
  ruleId: string;
  featureRef: string;
  content: string;
  sourceRef: string;
  confidence: 'high' | 'medium' | 'low';
  reviewStatus: string;
}

/** 解释分节(§15) */
export interface BaziInterpretationSection {
  key: string;
  title: string;
  content: string;
  featureIds: string[];
  ruleIds: string[];
  chartRefs: string[];
}

/** 引用(§15 citation trace) */
export interface BaziCitationRef {
  ruleId: string;
  source: string;
  title: string;
}

/** Bazi Interpretation(§15;三模式 concise/detailed/learning) */
export interface BaziInterpretation {
  method: 'bazi';
  chartId: string;
  mode: 'concise' | 'standard' | 'deep' | 'detailed' | 'learning';
  summary: BaziInterpretationSection;
  pillars: BaziInterpretationSection[];
  dayMasterSection: BaziInterpretationSection;
  elementsSection: BaziInterpretationSection;
  tenGodsSection?: BaziInterpretationSection;
  structureSection?: BaziInterpretationSection;
  limitations: string[];
  /** Stage 6-K,§12/§32/§39:专题小节(按 Topic Contract 的 sections 输出) */
  topicSections?: BaziInterpretationSection[];
  warnings: string[];
  sources: BaziCitationRef[];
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

/** 盘面记录验证项(§9 verification) */
export interface BaziVerificationRecord {
  item: string;
  status: VerificationStatus;
  note?: string;
}

/** Bazi Reading(§9;推荐结构) */
export interface BaziReading {
  method: 'bazi';
  engineVersion: string;
  schemaVersion: string;
  input: unknown;
  normalizedInput: unknown;
  chart: BaziChartData;
  derived: BaziFeatureSet;
  warnings: string[];
  provenance: Array<{ kind: string; id: string; version?: string; description?: string }>;
  verification: BaziVerificationRecord[];
  interpretation?: BaziInterpretation;
}

/** 注:BaziFortuneChart 在 bazi.ts 定义,此处不重复导出(避免 export * 冲突) */