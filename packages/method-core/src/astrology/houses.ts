/**
 * Angles + Houses(Stage 6-A)— ASC/MC + Placidus(§15-17/§41-42)
 * - ASC/MC 标准天文公式(恒星时 + 黄赤交角 + 纬度);
 * - Placidus 宫位:半弧比例迭代(§16 冻结 houseSystem=placidus);
 * - 高纬:不静默 fallback(§17 决策 A:HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE);
 * - 宫位边界:cusp 精确落在某宫 → 归入该宫(§72,统一规则)。
 */
import type { AstroAngle, AstroHouse, ZodiacSign } from '@fate-platform/schemas';
import { norm360, signOf } from './planets.js';
import { meanObliquity } from './julian.js';

/** 赤经(度)从黄经(度) + 黄赤交角 */
function raFromEcliptic(lambdaDeg: number, epsDeg: number): number {
  const l = (lambdaDeg * Math.PI) / 180;
  const e = (epsDeg * Math.PI) / 180;
  return norm360((Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l)) * 180) / Math.PI);
}

/** 黄经(度)从赤经(度) + 黄赤交角 */
function eclipticFromRA(raDeg: number, epsDeg: number): number {
  const r = (raDeg * Math.PI) / 180;
  const e = (epsDeg * Math.PI) / 180;
  return norm360((Math.atan2(Math.sin(r) * Math.cos(e), Math.cos(r)) * 180) / Math.PI);
}

/** 赤纬(度)从黄经(度) + 黄赤交角 */
function decFromEcliptic(lambdaDeg: number, epsDeg: number): number {
  const l = (lambdaDeg * Math.PI) / 180;
  const e = (epsDeg * Math.PI) / 180;
  return (Math.asin(Math.sin(l) * Math.sin(e)) * 180) / Math.PI;
}

/**
 * ASC 计算(§15)。
 * tan(ASC) = -cos(RAMC) / (sin(RAMC)·cos ε + tan φ·sin ε)
 */
export function ascendant(ramcDeg: number, latDeg: number, epsDeg: number): number {
  const ramc = (ramcDeg * Math.PI) / 180;
  const e = (epsDeg * Math.PI) / 180;
  const phi = (latDeg * Math.PI) / 180;
  const x = -Math.cos(ramc);
  const y = Math.sin(ramc) * Math.cos(e) + Math.tan(phi) * Math.sin(e);
  return norm360((Math.atan2(x, y) * 180) / Math.PI);
}

/**
 * MC 计算(§15)。
 * tan(MC) = tan(RAMC) / cos ε;用 atan2 处理象限。
 */
export function midheaven(ramcDeg: number, epsDeg: number): number {
  const ramc = (ramcDeg * Math.PI) / 180;
  const e = (epsDeg * Math.PI) / 180;
  return norm360((Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(e)) * 180) / Math.PI);
}

/**
 * Placidus 宫位(§16)。
 * 迭代:对宫位 11/12(MC→ASC 象限)与 2/3(ASC→IC 象限),
 * 找黄道上满足'半弧比例'的点(§26/§107 风险段)。
 * 高纬:若 AD 无定义(|tan φ·tan δ|>1)→ 抛 HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE(§17 决策 A)。
 */
function placidusCusp(ramcDeg: number, latDeg: number, epsDeg: number, house: 11 | 12 | 2 | 3): number {
  const phi = (latDeg * Math.PI) / 180;
  const e = (epsDeg * Math.PI) / 180;
  const ramc = ramcDeg;
  // 初始估计:按 30° 等分
  let lambda: number;
  if (house === 11) lambda = ramcDeg + 30;
  else if (house === 12) lambda = ramcDeg + 60;
  else if (house === 2) lambda = ramcDeg + 180 + 30;
  else lambda = ramcDeg + 180 + 60;
  lambda = norm360(lambda);
  for (let iter = 0; iter < 30; iter++) {
    const dec = (decFromEcliptic(lambda, epsDeg) * Math.PI) / 180;
    const t = Math.tan(phi) * Math.tan(dec);
    if (Math.abs(t) > 1) {
      throw new Error('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE');
    }
    const ad = (Math.asin(t) * 180) / Math.PI; // ascensional difference
    const ra = raFromEcliptic(lambda, epsDeg);
    // 半弧比例:对 11/12(上半,MC 之后),目标 RA = RAMC + f·(90+AD);
    // 对 2/3(下半,ASC 之后),目标 RA = RA_asc + f·(90-AD),其中 RA_asc = RAMC - (90+AD_asc)。
    let targetRA: number;
    if (house === 11) targetRA = ramc + (90 + ad) / 3;
    else if (house === 12) targetRA = ramc + (2 * (90 + ad)) / 3;
    else if (house === 2) {
      // 2 宫:ASC 之后 1/3 夜弧
      const ascLon = ascendant(ramc, latDeg, epsDeg);
      const ascDec = (decFromEcliptic(ascLon, epsDeg) * Math.PI) / 180;
      const ascAD = (Math.asin(Math.tan(phi) * Math.tan(ascDec)) * 180) / Math.PI;
      const ascRA = raFromEcliptic(ascLon, epsDeg);
      targetRA = ascRA + (90 - ascAD) / 3;
    } else {
      const ascLon = ascendant(ramc, latDeg, epsDeg);
      const ascDec = (decFromEcliptic(ascLon, epsDeg) * Math.PI) / 180;
      const ascAD = (Math.asin(Math.tan(phi) * Math.tan(ascDec)) * 180) / Math.PI;
      const ascRA = raFromEcliptic(ascLon, epsDeg);
      targetRA = ascRA + (2 * (90 - ascAD)) / 3;
    }
    const newLambda = eclipticFromRA(norm360(targetRA), epsDeg);
    if (Math.abs(norm360(newLambda - lambda)) < 1e-9) {
      lambda = newLambda;
      break;
    }
    lambda = newLambda;
  }
  return norm360(lambda);
}

/**
 * 完整角度 + 宫位(§41-42)。
 * 返回 { angles, houses } — houses 1..12 完整且唯一。
 * 宫位定义:ASC=1, MC=10, DSC=7, IC=4;11/12/2/3 迭代;其余为对宫。
 */
export function anglesAndHouses(ramcDeg: number, latDeg: number, epsDeg: number): {
  angles: { ascendant: { absoluteLongitude: number; sign: ZodiacSign; degreeWithinSign: number }; midheaven: { absoluteLongitude: number; sign: ZodiacSign; degreeWithinSign: number } };
  houses: Array<{ houseNumber: number; absoluteLongitude: number; sign: ZodiacSign; degreeWithinSign: number }>;
} {
  const asc = ascendant(ramcDeg, latDeg, epsDeg);
  const mc = midheaven(ramcDeg, epsDeg);
  const c11 = placidusCusp(ramcDeg, latDeg, epsDeg, 11);
  const c12 = placidusCusp(ramcDeg, latDeg, epsDeg, 12);
  const c2 = placidusCusp(ramcDeg, latDeg, epsDeg, 2);
  const c3 = placidusCusp(ramcDeg, latDeg, epsDeg, 3);
  const longs: Record<number, number> = {
    1: asc, 10: mc, 11: c11, 12: c12, 2: c2, 3: c3,
    4: norm360(mc + 180), 5: norm360(c3 + 180), 6: norm360(c2 + 180),
    7: norm360(asc + 180), 8: norm360(c12 + 180), 9: norm360(c11 + 180),
  };
  const houses: Array<{ houseNumber: number; absoluteLongitude: number; sign: ZodiacSign; degreeWithinSign: number }> = [];
  for (let n = 1; n <= 12; n++) {
    const lon = longs[n];
    const s = signOf(lon);
    houses.push({ houseNumber: n, absoluteLongitude: lon, sign: s.sign, degreeWithinSign: s.degreeWithinSign });
  }
  const ascS = signOf(asc);
  const mcS = signOf(mc);
  return {
    angles: {
      ascendant: { absoluteLongitude: asc, sign: ascS.sign, degreeWithinSign: ascS.degreeWithinSign },
      midheaven: { absoluteLongitude: mc, sign: mcS.sign, degreeWithinSign: mcS.degreeWithinSign },
    },
    houses,
  };
}

/**
 * 星体入宫(§43):确定性 House placement。
 * 规则:行星黄经落入 (cusp_n, cusp_{n+1}] → house n;
 * 精确落在 cusp 上 → 归入该 cusp 的宫(§72)。
 */
export function planetHouse(planetLon: number, houses: Array<{ houseNumber: number; absoluteLongitude: number }>): number {
  const lon = norm360(planetLon);
  for (let n = 1; n <= 12; n++) {
    const start = houses.find((h) => h.houseNumber === n)!.absoluteLongitude;
    const end = houses.find((h) => h.houseNumber === (n % 12) + 1)!.absoluteLongitude;
    if (start <= end) {
      if (lon > start && lon <= end) return n;
    } else {
      if (lon > start || lon <= end) return n;
    }
  }
  return 1; // fallback(理论不可达)
}