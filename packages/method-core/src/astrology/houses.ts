/**
 * Angles + Houses(Stage 6-A;6-A.1 修复)— ASC/MC + Placidus(§15-17/§41-42/§86)
 *
 * 6-A.1 修复:Placidus 改用 Swiss Ephemeris 权威算法(极高 pole-height 迭代 + Asc1/Asc2 球面投影)。
 * 原半弧简化实现对中间宫(2/3/5/6/8/9/11/12)系统性偏差 3-160°,经独立对拍(CNHJS Swiss Ephemeris 移植)
 * 发现并修复(§86)。
 * - ASC/MC 标准公式(恒星时 + 黄赤交角 + 纬度);
 * - Placidus:SWE pole-height 迭代(§16);
 * - 高纬:不静默 fallback(§17 决策 A:HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE);
 * - 对宫:cusp[4]=cusp[10]+180, cusp[5]=cusp[11]+180, cusp[6]=cusp[12]+180,
 *        cusp[7]=cusp[1]+180, cusp[8]=cusp[2]+180, cusp[9]=cusp[3]+180(§22)。
 */
import type { ZodiacSign } from '@fate-platform/schemas';
import { norm360, signOf } from './planets.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const VERY_SMALL = 1e-12;

function sind(d: number) { return Math.sin(d * DEG); }
function cosd(d: number) { return Math.cos(d * DEG); }
function tand(d: number) { return Math.tan(d * DEG); }
function asind(x: number) { return Math.asin(Math.max(-1, Math.min(1, x))) * RAD; }
function atand(x: number) { return Math.atan(x) * RAD; }
function acosd(x: number) { return Math.acos(Math.max(-1, Math.min(1, x))) * RAD; }
function deghnorm(d: number) { return ((d % 360) + 360) % 360; }

/** Asc1: 象限处理 + Asc2(§86;Swiss Ephemeris) */
function Asc1(x1: number, f: number, sine: number, cose: number) {
  let ass;
  x1 = deghnorm(x1);
  const n = Math.floor(x1 / 90) + 1;
  if (Math.abs(90 - f) < VERY_SMALL) return 180;
  if (Math.abs(90 + f) < VERY_SMALL) return 0;
  if (n === 1) ass = Asc2(x1, f, sine, cose);
  else if (n === 2) ass = 180 - Asc2(180 - x1, -f, sine, cose);
  else if (n === 3) ass = 180 + Asc2(x1 - 180, -f, sine, cose);
  else ass = 360 - Asc2(360 - x1, f, sine, cose);
  ass = deghnorm(ass);
  if (Math.abs(ass - 90) < VERY_SMALL) ass = 90;
  if (Math.abs(ass - 270) < VERY_SMALL) ass = 270;
  return ass;
}

/** Asc2: 球面投影(§86;Swiss Ephemeris CT5) */
function Asc2(x: number, f: number, sine: number, cose: number) {
  let ass = -tand(f) * sine + cose * cosd(x);
  if (Math.abs(ass) < VERY_SMALL) ass = 0;
  let sinx = sind(x);
  if (Math.abs(sinx) < VERY_SMALL) sinx = 0;
  if (sinx === 0) {
    ass = ass < 0 ? -VERY_SMALL : VERY_SMALL;
  } else if (ass === 0) {
    ass = sinx < 0 ? -90 : 90;
  } else {
    ass = atand(sinx / ass);
  }
  if (ass < 0) ass = 180 + ass;
  return ass;
}

/**
 * ASC 计算(§15)。
 */
export function ascendant(ramcDeg: number, latDeg: number, epsDeg: number) {
  const sine = sind(epsDeg);
  const cose = cosd(epsDeg);
  return Asc1(ramcDeg + 90, latDeg, sine, cose);
}

/** MC(§15) */
export function midheaven(ramcDeg: number, epsDeg: number) {
  const cose = cosd(epsDeg);
  const mc = atand(tand(ramcDeg) / cose);
  if (ramcDeg > 90 && ramcDeg <= 270) return deghnorm(mc + 180);
  if (Math.abs(ramcDeg - 90) <= VERY_SMALL) return 90;
  if (Math.abs(ramcDeg - 270) <= VERY_SMALL) return 270;
  return deghnorm(mc);
}

/**
 * Placidus cusp 11/12/2/3(Swiss Ephemeris pole-height 迭代,§86)。
 * rectascBase + offset(RAMC+30/+60/+120/+150);pole 由迭代确定。
 */
function placidusCuspSWE(ramcDeg: number, latDeg: number, epsDeg: number, offsetDeg: number, divisor: number, fh: number) {
  const sine = sind(epsDeg);
  const cose = cosd(epsDeg);
  const tanfi = tand(latDeg);
  const rectasc = deghnorm(offsetDeg + ramcDeg);
  const tane = tand(epsDeg);
  // 高纬:极圈内拒绝(§17)
  if (Math.abs(latDeg) >= 90 - epsDeg) throw new Error('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE');
  let tant = tand(asind(sine * sind(Asc1(rectasc, fh, sine, cose))));
  if (Math.abs(tant) < VERY_SMALL) return rectasc;
  let f = atand(sind(asind(tanfi * tant) / divisor) / tant);
  let cusp = Asc1(rectasc, f, sine, cose);
  let cuspsv = 0;
  const niterMax = 30;
  let i;
  for (i = 1; i <= niterMax; i++) {
    tant = tand(asind(sine * sind(cusp)));
    if (Math.abs(tant) < VERY_SMALL) { cusp = rectasc; break; }
    f = atand(sind(asind(tanfi * tant) / divisor) / tant);
    cusp = Asc1(rectasc, f, sine, cose);
    if (i > 1 && Math.abs(deghnorm(cusp) - cuspsv) < 1.0 / 360000.0) break;
    cuspsv = deghnorm(cusp);
  }
  if (i >= niterMax) throw new Error('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE');
  return deghnorm(cusp);
}

/**
 * 完整角度 + 宫位(§41-42/§86)。
 * 现代编号:house 1 = ASC, 10 = MC, 4 = IC, 7 = DSC。
 */
export function anglesAndHouses(ramcDeg: number, latDeg: number, epsDeg: number) {
  const sine = sind(epsDeg);
  const cose = cosd(epsDeg);
  const asc = Asc1(ramcDeg + 90, latDeg, sine, cose);
  const mc = midheaven(ramcDeg, epsDeg);
  // SWE Placidus: fh1/fh2 pole precompute
  const tane = tand(epsDeg);
  const a = asind(tand(latDeg) * tane);
  const fh1 = atand(sind(a / 3) / tane);
  const fh2 = atand(sind((a * 2) / 3) / tane);
  const c11 = placidusCuspSWE(ramcDeg, latDeg, epsDeg, 30, 3, fh1);
  const c12 = placidusCuspSWE(ramcDeg, latDeg, epsDeg, 60, 1.5, fh2);
  const c2 = placidusCuspSWE(ramcDeg, latDeg, epsDeg, 120, 1.5, fh2);
  const c3 = placidusCuspSWE(ramcDeg, latDeg, epsDeg, 150, 3, fh1);
  const longs: Record<number, number> = {
    1: asc, 2: c2, 3: c3, 4: deghnorm(mc + 180),
    5: deghnorm(c11 + 180), 6: deghnorm(c12 + 180), 7: deghnorm(asc + 180),
    8: deghnorm(c2 + 180), 9: deghnorm(c3 + 180), 10: mc, 11: c11, 12: c12,
  };
  const houses = [];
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
 * 规则:行星黄经落入 (cusp_n, cusp_{n+1}] → house n;精确 cusp → 新宫(§72)。
 */
export function planetHouse(planetLon: number, houses: Array<{ houseNumber: number; absoluteLongitude: number }>) {
  const lon = norm360(planetLon);
  for (let n = 1; n <= 12; n++) {
    const hStart = houses.find((h) => h.houseNumber === n);
    const hEnd = houses.find((h) => h.houseNumber === (n % 12) + 1);
    if (!hStart || !hEnd) continue;
    const start = hStart.absoluteLongitude;
    const end = hEnd.absoluteLongitude;
    if (start <= end) {
      if (lon > start && lon <= end) return n;
    } else {
      if (lon > start || lon <= end) return n;
    }
  }
  return 1;
}