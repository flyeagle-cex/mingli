/**
 * bazi(八字)Calculator 内部类型(Stage 3-A)
 * 对外输出遵循冻结 Schema(packages/schemas/src/bazi.ts)。
 */
import type {
  BaziChartData,
  EarthlyBranch,
  FortuneChartInput,
  HeavenlyStem,
} from '@fate-platform/schemas';
import type { ProvenanceEntry } from '../adapter.js';

/** 引擎/库版本常量(与 THIRD_PARTY.md、STAGE3_A_REPORT.md 保持一致) */
export const BAZI_ENGINE_VERSION = 'bazi@0.1.0';
export const BAZI_LIBRARY_NAME = 'lunar-javascript';
export const BAZI_LIBRARY_VERSION = '1.7.7';

/** 规范化后的八字输入(全部字段已校验/设默认) */
export interface BaziNormalizedInput {
  /** YYYY-MM-DD */
  birthDate: string;
  /** HH:mm */
  birthTime: string;
  /** 出生地点(Stage 3-A 为 metadata,不参与计算) */
  birthPlace?: string;
  gender?: 'male' | 'female' | 'other';
  /** IANA 时区(默认 Asia/Shanghai) */
  timezone: string;
  /** Stage 3-A 仅支持 false;true 在 validate 阶段被拒绝 */
  useTrueSolarTime: boolean;
}

/** 基础历法元数据(确定性,写入 FortuneChart.calendar) */
export interface BaziCalendarMetadata {
  engineVersion: string;
  library: string;
  libraryVersion: string;
  solarDate: string;
  solarTime: string;
  timezone: string;
  lunarDate: string;
  jieqi?: {
    previous?: string;
    next?: string;
  };
  /** 日界规则:lunar-javascript sect=2 默认 → 子正换日(23:00–23:59 日柱不换日) */
  dayStartRule: 'zizheng' | 'zichu';
  /** 年界:立春 */
  yearBoundary: 'lichun';
  /** 月柱:节气(节)切月 */
  monthRule: 'jieqi';
}

export interface BaziCalculationResult {
  chart: BaziChartData;
  calendar: BaziCalendarMetadata;
  warnings: string[];
  provenance: ProvenanceEntry[];
}

/** FortuneChart.input 字段提取(供组装) */
export function pickInputFields(input: FortuneChartInput): FortuneChartInput {
  return {
    birthDate: input.birthDate,
    birthTime: input.birthTime,
    birthPlace: input.birthPlace,
    gender: input.gender,
    timezone: input.timezone,
    calendar: 'solar',
    useTrueSolarTime: input.useTrueSolarTime,
  };
}

export type { EarthlyBranch, HeavenlyStem };
