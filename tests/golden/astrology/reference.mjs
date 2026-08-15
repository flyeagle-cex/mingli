/**
 * Independent Reference(Stage 6-A.1)— 与生产引擎分离的 ASC/MC/Houses 参考实现
 *
 * 独立性(§4/§5/§47):
 * - 行星:astronomia VSOP87B + ELP2000(独立于 astronomy-engine);
 * - 恒星时:astronomia IAU82 sidereal.mean(jd)(独立于 astronomy-engine SiderealTime);
 * - ASC/MC/Placidus:Swiss Ephemeris 权威算法(独立编码;6-A.1 替换旧半弧简化)。
 *
 * 仅用于验证;不进入生产路径(§48)。
 */
import { resolve } from 'node:path';

export function norm360(d) { return ((d % 360) + 360) % 360; }

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
export function signOf(lon) {
  const n = norm360(lon);
  const i = Math.floor(n / 30);
  return { sign: SIGNS[i], degreeWithinSign: n - i * 30 };
}

export async function independentGmstHours(jd) {
  const a = await import('astronomia');
  return a.sidereal.mean(jd) / 3600;
}

export function independentObliquity(jd) {
  const T = (jd - 2451545.0) / 36525.0;
  return 23.4392911 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T * T * T;
}

// ---- Swiss Ephemeris Placidus helpers(独立编码,§86) ----
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const VS = 1e-12;
function sind(d) { return Math.sin(d * DEG); }
function cosd(d) { return Math.cos(d * DEG); }
function tand(d) { return Math.tan(d * DEG); }
function asind(x) { return Math.asin(Math.max(-1, Math.min(1, x))) * RAD; }
function atand(x) { return Math.atan(x) * RAD; }
function dnorm(d) { return ((d % 360) + 360) % 360; }

function Asc2(x, f, sine, cose) {
  let ass = -tand(f) * sine + cose * cosd(x);
  if (Math.abs(ass) < VS) ass = 0;
  let sinx = sind(x);
  if (Math.abs(sinx) < VS) sinx = 0;
  if (sinx === 0) ass = ass < 0 ? -VS : VS;
  else if (ass === 0) ass = sinx < 0 ? -90 : 90;
  else ass = atand(sinx / ass);
  if (ass < 0) ass = 180 + ass;
  return ass;
}

function Asc1(x1, f, sine, cose) {
  x1 = dnorm(x1);
  const n = Math.floor(x1 / 90) + 1;
  if (Math.abs(90 - f) < VS) return 180;
  if (Math.abs(90 + f) < VS) return 0;
  let ass;
  if (n === 1) ass = Asc2(x1, f, sine, cose);
  else if (n === 2) ass = 180 - Asc2(180 - x1, -f, sine, cose);
  else if (n === 3) ass = 180 + Asc2(x1 - 180, -f, sine, cose);
  else ass = 360 - Asc2(360 - x1, f, sine, cose);
  return dnorm(ass);
}

function placSWE(ramcDeg, latDeg, epsDeg, offsetDeg, divisor, fh) {
  const sine = sind(epsDeg), cose = cosd(epsDeg), tanfi = tand(latDeg);
  const tane = tand(epsDeg);
  if (Math.abs(latDeg) >= 90 - epsDeg) throw new Error('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE');
  const rectasc = dnorm(offsetDeg + ramcDeg);
  let tant = tand(asind(sine * sind(Asc1(rectasc, fh, sine, cose))));
  if (Math.abs(tant) < VS) return rectasc;
  let f = atand(sind(asind(tanfi * tant) / divisor) / tant);
  let cusp = Asc1(rectasc, f, sine, cose);
  let prev = 0;
  for (let i = 1; i <= 30; i++) {
    tant = tand(asind(sine * sind(cusp)));
    if (Math.abs(tant) < VS) { cusp = rectasc; break; }
    f = atand(sind(asind(tanfi * tant) / divisor) / tant);
    cusp = Asc1(rectasc, f, sine, cose);
    if (i > 1 && Math.abs(dnorm(cusp) - prev) < 1.0 / 360000.0) break;
    prev = dnorm(cusp);
  }
  return dnorm(cusp);
}

export function independentAnglesHouses(ramcDeg, latDeg, epsDeg) {
  const sine = sind(epsDeg), cose = cosd(epsDeg);
  const asc = Asc1(ramcDeg + 90, latDeg, sine, cose);
  const mc = atand(tand(ramcDeg) / cose);
  const mc2 = ramcDeg > 90 && ramcDeg <= 270 ? dnorm(mc + 180) : dnorm(mc);
  const tane = tand(epsDeg);
  const a = asind(tand(latDeg) * tane);
  const fh1 = atand(sind(a / 3) / tane);
  const fh2 = atand(sind((a * 2) / 3) / tane);
  const c11 = placSWE(ramcDeg, latDeg, epsDeg, 30, 3, fh1);
  const c12 = placSWE(ramcDeg, latDeg, epsDeg, 60, 1.5, fh2);
  const c2 = placSWE(ramcDeg, latDeg, epsDeg, 120, 1.5, fh2);
  const c3 = placSWE(ramcDeg, latDeg, epsDeg, 150, 3, fh1);
  const cusps = {
    1: asc, 2: c2, 3: c3, 4: dnorm(mc2 + 180),
    5: dnorm(c11 + 180), 6: dnorm(c12 + 180), 7: dnorm(asc + 180),
    8: dnorm(c2 + 180), 9: dnorm(c3 + 180), 10: mc2, 11: c11, 12: c12,
  };
  return { asc, mc: mc2, cusps };
}
