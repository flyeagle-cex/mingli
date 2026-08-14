/**
 * bazi(八字)Chart 数据类型 — Schema Review Gate 冻结(Stage 3 Calculator 输出契约)
 *
 * 定位:
 * - BaziChartData 是 FortuneChart<T> 中 T 的正式类型(替代 Stage 1-C 的 BaziMockChartData 形态)。
 * - Stage 3 真实 Calculator 的唯一输出 = FortuneChart<BaziChartData>(不得返回 HTML/React/自然语言)。
 * - Mock 与 Real 使用同一结构,仅值不同;Mock 防误导标记由 MOCK_ONLY/NOT_REAL_CALCULATION/
 *   calculationConfidence:0/warnings/MockNotice 承担(见 SCHEMA_REVIEW_GATE_REPORT.md §Mock Compatibility)。
 *
 * 范围(Stage 3A):四柱 + 五行分布 + 十神;大运进入 Stage 3B(Golden Cases 验证后,见 ADR-009)。
 * 神煞/格局/流年/流月等不属于基础 Calculator Schema。
 */

import type { FortuneChart } from './fortune-chart.js';

/** 天干(十干) */
export type HeavenlyStem =
  | '甲' | '乙' | '丙' | '丁' | '戊'
  | '己' | '庚' | '辛' | '壬' | '癸';

/** 地支(十二支) */
export type EarthlyBranch =
  | '子' | '丑' | '寅' | '卯' | '辰' | '巳'
  | '午' | '未' | '申' | '酉' | '戌' | '亥';

/** 五行(分布用 key,英文标识避免 i18n 绑定) */
export type WuxingElement = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

/** 十神(日主与其他天干的关系,确定性映射;含义属于 Knowledge/Interpretation 层) */
export type TenGod =
  | '比肩' | '劫财' | '食神' | '伤官'
  | '偏财' | '正财' | '七杀' | '正官'
  | '偏印' | '正印';

/** 单柱:天干 + 地支 */
export interface BaziPillar {
  stem: HeavenlyStem;
  branch: EarthlyBranch;
}

/** 四柱 */
export interface BaziFourPillars {
  year: BaziPillar;
  month: BaziPillar;
  day: BaziPillar;
  hour: BaziPillar;
}

/** 五行分布(数量;不做强弱/喜用等主观判定,那属于 Interpretation 层) */
export interface BaziFiveElements {
  distribution: Record<WuxingElement, number>;
}

/** 八字盘面正式数据(Stage 3 Calculator 输出 chart 字段) */
export interface BaziChartData {
  /** 四柱(年/月/日/时) */
  fourPillars: BaziFourPillars;
  /** 五行分布(可选:Stage 3A 若未实现可省略) */
  fiveElements?: BaziFiveElements;
  /** 十神(日主对四柱天干/地支藏干的映射,可选) */
  tenGods?: TenGod[];
  /** 大运(Stage 3B;Golden Cases 验证通过前不进入本结构) */
  dayun?: unknown;
}

/** 八字 Calculator 标准输出容器 */
export type BaziFortuneChart = FortuneChart<BaziChartData>;
