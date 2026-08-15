/**
 * Astrology Calculator(Stage 6-A)— 确定性本命星盘(§1/§2)
 * 组装 AstrologyChartData;禁止 LLM 参与任何数值(§2)。
 */
import * as Astronomy from 'astronomy-engine';
import type { AstrologyChartData, AstrologyInput } from '@fate-platform/schemas';
import { utcToJulianDay, meanObliquity, localSiderealTime } from './julian.js';
import { allPlanetPositions } from './planets.js';
import { anglesAndHouses, planetHouse } from './houses.js';
import { allAspects, ASPECT_ORB_POLICY } from './aspects.js';
import { validateAstrologyInput, normalizeAstrologyInput } from './normalize-input.js';
import type { AstrologyNormalizedInput } from './types.js';

export const ASTROLOGY_SCHEMA_VERSION = 'astrology@0.1.0';
export const ASTROLOGY_CONVENTION_VERSION = 'astrology-conventions@0.1.0';
export const ASTROLOGY_ENGINE_VERSION = 'astronomy-engine@2.1.19';

/** 支持的日期范围(依赖精度冻结,§59;astronomy-engine 支持 1600-2200 精确) */
export const ASTROLOGY_SUPPORTED_DATE_RANGE = { from: '1600-01-01', to: '2200-12-31' };

/** 由规范化输入计算 AstrologyChartData(核心确定性入口) */
export function calculateAstrologyChart(normalized: AstrologyNormalizedInput): AstrologyChartData {
  const utcInstant = normalized.utcInstant;
  const jd = utcToJulianDay(utcInstant);
  // 检查日期范围
  const dateStr = utcInstant.slice(0, 10);
  if (dateStr < ASTROLOGY_SUPPORTED_DATE_RANGE.from || dateStr > ASTROLOGY_SUPPORTED_DATE_RANGE.to) {
    throw new Error('UNSUPPORTED_DATE_RANGE');
  }
  const date = new Date(utcInstant);
  const gast = Astronomy.SiderealTime(date); // 小时
  const lst = localSiderealTime(gast, normalized.longitude);
  const ramc = lst * 15;
  const eps = meanObliquity(jd);

  // 行星(未入宫)
  const planetsRaw = allPlanetPositions(date);

  // 角度 + 宫位
  const { angles, houses } = anglesAndHouses(ramc, normalized.latitude, eps);

  // 行星入宫
  const planets = planetsRaw.map((p) => ({
    ...p,
    house: planetHouse(p.absoluteLongitude, houses),
  }));

  // 相位(仅用已验证经度 + 冻结 orb policy 派生,§106)
  const aspects = allAspects(planets);

  return {
    utcInstant,
    julianDay: jd,
    localSiderealTime: lst,
    planets,
    angles: {
      ascendant: { key: 'asc', absoluteLongitude: angles.ascendant.absoluteLongitude, sign: angles.ascendant.sign, degreeWithinSign: angles.ascendant.degreeWithinSign },
      midheaven: { key: 'mc', absoluteLongitude: angles.midheaven.absoluteLongitude, sign: angles.midheaven.sign, degreeWithinSign: angles.midheaven.degreeWithinSign },
    },
    houses: houses.map((h) => ({ ...h })),
    aspects,
    conventions: {
      zodiac: 'tropical',
      chartType: 'natal',
      houseSystem: 'placidus',
      engine: 'astronomy-engine',
      engineVersion: ASTROLOGY_ENGINE_VERSION,
      schemaVersion: ASTROLOGY_SCHEMA_VERSION,
      calculationConventionVersion: ASTROLOGY_CONVENTION_VERSION,
      aspectOrbPolicy: { ...ASPECT_ORB_POLICY },
      polarFallbackUsed: false,
      supportedDateRange: ASTROLOGY_SUPPORTED_DATE_RANGE,
    },
  };
}

/** 便捷入口:原始输入 → AstrologyChartData(校验失败抛错) */
export function calculateAstrology(input: unknown): AstrologyChartData {
  const v = validateAstrologyInput(input);
  if (!v.ok) {
    throw new Error('ASTROLOGY_VALIDATION: ' + v.errors.map((e) => e.code).join(', '));
  }
  return calculateAstrologyChart(normalizeAstrologyInput(input));
}