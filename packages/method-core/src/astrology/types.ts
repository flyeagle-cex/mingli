/**
 * Astrology Calculator 类型(Stage 6-A)
 */
import type { AstrologyInput, ZodiacSign, AstroBody } from '@fate-platform/schemas';

/** 规范化占星输入(校验通过后的内部形态) */
export interface AstrologyNormalizedInput {
  birthDate: string;
  birthTime: string;
  timezone: string;
  latitude: number;
  longitude: number;
  birthPlaceLabel?: string;
  houseSystem: 'placidus';
  /** 本地时间对应的 UTC 时刻(ISO;时区/DST 归一化结果,§29) */
  utcInstant: string;
}

/** 计算器输出(内部;最终组装进 FortuneChart<AstrologyChartData>) */
export interface AstrologyCalculationResult {
  chart: import('@fate-platform/schemas').AstrologyChartData;
  warnings: string[];
  provenance: import('../adapter.js').ProvenanceEntry[];
}

export { AstrologyInput, ZodiacSign, AstroBody };