/**
 * astrology(西方占星)Chart 数据类型 — Stage 6-A(确定性 Natal Calculator)
 *
 * 定位:
 * - AstrologyChartData 是 FortuneChart<T> 中 T 的正式类型(第二个 Method);
 * - Stage 6-A 唯一输出 = FortuneChart<AstrologyChartData>(不含 Interpretation/Knowledge);
 * - 星体/宫位/相位全部由确定性代码产生(禁止 LLM,§2);
 * - 第三方库对象绝不直接泄漏进 FortuneChart(§40)—— 本 Schema 即自有格式。
 *
 * V1 范围(ADR-013 冻结):Tropical / Natal / Geocentric / Placidus / 10 星 / ASC+MC / 12 宫 / 5 major aspects。
 * 不含:Chiron/Lilith/小行星/恒星/Transit/Synastry(§14/§84-85)。
 */

import type { FortuneChart } from './fortune-chart.js';

/** 黄道十二星座(Tropical) */
export type ZodiacSign =
  | 'aries' | 'taurus' | 'gemini' | 'cancer' | 'leo' | 'virgo'
  | 'libra' | 'scorpio' | 'sagittarius' | 'capricorn' | 'aquarius' | 'pisces';

/** 天体(10 行星 + 日月;P0 集,§14) */
export type AstroBody =
  | 'sun' | 'moon' | 'mercury' | 'venus' | 'mars'
  | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto';

/** 宫位制(V1 仅 placidus,§16;高纬不静默 fallback,§17) */
export type HouseSystem = 'placidus';

/** 相位类型(V1 仅 5 major,§18) */
export type AspectType = 'conjunction' | 'opposition' | 'trine' | 'square' | 'sextile';

/** 星历引擎(provenance,§51) */
export type AstrologyEngineId = 'astronomy-engine';

/** 黄道类型(V1 仅 tropical,§12) */
export type ZodiacType = 'tropical';

/** 星盘类型(V1 仅 natal geocentric,§13) */
export type ChartType = 'natal';

/** 观测者坐标(§32/§26;计算只依赖 lat/lon/timezone,出生地文本仅供 UI) */
export interface AstroCoordinates {
  latitude: number;   // [-90, 90] 北为正
  longitude: number;  // [-180, 180] 东为正(East positive)
}

/** 占星输入(独立于 Bazi 输入,§25/§37;禁止用 Bazi 字段强扩) */
export interface AstrologyInput {
  /** 本地出生日期 YYYY-MM-DD */
  birthDate: string;
  /** 本地出生时间 HH:mm(24h) */
  birthTime: string;
  /** IANA 时区(如 Asia/Shanghai;禁止仅 UTC+8,§28) */
  timezone: string;
  /** 纬度(北正) */
  latitude: number;
  /** 经度(东正) */
  longitude: number;
  /** 出生地文本(仅 UI 展示,§26) */
  birthPlaceLabel?: string;
  /** 宫位制(V1 默认 placidus,显式冻结,§16) */
  houseSystem?: 'placidus';
}

/** 星座 + 宫内度数(§23:保存数值,不保存'狮子座3度'字符串) */
export interface SignPosition {
  /** 绝对黄经 0≤lon<360 */
  absoluteLongitude: number;
  sign: ZodiacSign;
  /** 星座内度数 0≤d<30 */
  degreeWithinSign: number;
}

/** 星体位置(§39) */
export interface AstroPlanetPosition extends SignPosition {
  body: AstroBody;
  /** 黄纬(度,北为正;可选) */
  latitude?: number;
  /** 与地球距离(AU;可选) */
  distance?: number;
  /** 黄经速度(度/天;用于逆行判定,§21) */
  speedLongitude?: number;
  /** 逆行(由 speedLongitude<0 确定性计算,§21;禁止 LLM) */
  retrograde: boolean;
  /** 所在宫位 1..12(确定性 House placement,§43) */
  house: number;
}

/** 角度(§15/§41) */
export interface AstroAngle extends SignPosition {
  /** 'asc' | 'mc' */
  key: 'asc' | 'mc';
}

/** 宫位(§42) */
export interface AstroHouse extends SignPosition {
  /** 1..12,完整且唯一 */
  houseNumber: number;
}

/** 相位(§44) */
export interface AstroAspect {
  bodyA: AstroBody;
  bodyB: AstroBody;
  type: AspectType;
  /** 目标角度(0/60/90/120/180) */
  exactAngle: number;
  /** 实际最短夹角(0..180,正确处理 359°/1°→2°,§46) */
  actualSeparation: number;
  /** 超出 exactAngle 的量(度) */
  orb: number;
}

/** 计算口径(§36/§51:provenance 关键字段) */
export interface AstrologyConventions {
  zodiac: 'tropical';
  chartType: 'natal';
  houseSystem: 'placidus';
  engine: 'astronomy-engine';
  engineVersion: string;
  schemaVersion: string;
  calculationConventionVersion: string;
  /** 相位容许度策略(§19/§36) */
  aspectOrbPolicy: Record<AspectType, number>;
  /** 是否发生高纬降级(本 V1 禁止静默 fallback,§17) */
  polarFallbackUsed: false;
  /** 支持的日期范围(依赖精度冻结,§59) */
  supportedDateRange: { from: string; to: string };
}

/** 星盘核心数据(§38) */
export interface AstrologyChartData {
  /** 归一化后的 UTC 时刻(ISO;时区/DST 处理结果,§29/§34) */
  utcInstant: string;
  /** 儒略日(UT,§34) */
  julianDay: number;
  /** 本地恒星时(小时,0..24;用于 ASC/MC/宫位,§15) */
  localSiderealTime: number;
  /** 行星位置(10 星,§14) */
  planets: AstroPlanetPosition[];
  /** 角度(ASC/MC) */
  angles: { ascendant: AstroAngle; midheaven: AstroAngle };
  /** 12 宫(§42) */
  houses: AstroHouse[];
  /** 5 major aspects(§18/§44) */
  aspects: AstroAspect[];
  /** 计算口径 */
  conventions: AstrologyConventions;
}

export type { FortuneChart };
