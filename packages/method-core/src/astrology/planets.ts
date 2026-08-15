/**
 * Planetary Positions(Stage 6-A)— astronomy-engine(§5/§7 决策:MIT,纯 JS,不捆绑 Swiss Ephemeris)
 * 10 星地心黄经/黄纬/距离/速度(§14/§21/§24);
 * 第三方对象绝不泄漏(§40):只映射到自有 AstroPlanetPosition。
 */
import * as Astronomy from 'astronomy-engine';
import type { AstroBody, AstroPlanetPosition, ZodiacSign } from '@fate-platform/schemas';

export const ASTRO_BODIES: AstroBody[] = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

const BODY_MAP: Record<AstroBody, Astronomy.Body> = {
  sun: Astronomy.Body.Sun,
  moon: Astronomy.Body.Moon,
  mercury: Astronomy.Body.Mercury,
  venus: Astronomy.Body.Venus,
  mars: Astronomy.Body.Mars,
  jupiter: Astronomy.Body.Jupiter,
  saturn: Astronomy.Body.Saturn,
  uranus: Astronomy.Body.Uranus,
  neptune: Astronomy.Body.Neptune,
  pluto: Astronomy.Body.Pluto,
};

const SIGNS: ZodiacSign[] = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

/** 黄经 → 星座 + 宫内度数(§22-23) */
export function signOf(longitude: number): { sign: ZodiacSign; degreeWithinSign: number } {
  const norm = ((longitude % 360) + 360) % 360;
  const idx = Math.floor(norm / 30);
  return { sign: SIGNS[idx], degreeWithinSign: norm - idx * 30 };
}

/** 归一化角度 0..360 */
export function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** 最短角距(0..180;§46:359°/1° → 2°) */
export function angularSeparation(a: number, b: number): number {
  const d = Math.abs(norm360(a) - norm360(b));
  return d > 180 ? 360 - d : d;
}

/** 提取单星位置(地心黄道;retrograde 由速度判定,§21) */
function planetPosition(body: AstroBody, date: Date): Omit<AstroPlanetPosition, 'house'> {
  // astronomy-engine 的 Ecliptic().elon/elat 返回度数(非弧度);GeoVector 返回 AU。
  const gv = Astronomy.GeoVector(BODY_MAP[body], date, true);
  const ecl = Astronomy.Ecliptic(gv);
  const lon = norm360(ecl.elon);
  const lat = ecl.elat;
  // 速度:取 ±1 分钟差分(黄经速度 度/天)
  const t1 = new Date(date.getTime() - 60_000);
  const t2 = new Date(date.getTime() + 60_000);
  const lon1 = norm360(Astronomy.Ecliptic(Astronomy.GeoVector(BODY_MAP[body], t1, true)).elon);
  const lon2 = norm360(Astronomy.Ecliptic(Astronomy.GeoVector(BODY_MAP[body], t2, true)).elon);
  let dl = lon2 - lon1;
  if (dl > 180) dl -= 360;
  if (dl < -180) dl += 360;
  const speedLongitude = dl * 720; // 度/天(2 分钟窗口 × 720)
  const sign = signOf(lon);
  return {
    body,
    absoluteLongitude: lon,
    sign: sign.sign,
    degreeWithinSign: sign.degreeWithinSign,
    latitude: lat,
    distance: Math.hypot(gv.x, gv.y, gv.z),
    speedLongitude,
    retrograde: speedLongitude < 0,
  };
}

/** 全部 10 星(返回未分配宫位的原始位置;宫位在 houses.ts 后填入) */
export function allPlanetPositions(date: Date): Array<Omit<AstroPlanetPosition, 'house'>> {
  return ASTRO_BODIES.map((b) => planetPosition(b, date));
}