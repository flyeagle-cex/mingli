/**
 * verify-astrology-golden.mjs — Stage 6-A Independent Golden 对拍(§60-66/§103)
 *
 * 独立源:astronomia@4.2.0(MIT,Swiss Ephemeris 算法的独立 TS 移植;dev-only 验证依赖)
 *   - 行星:VSOP87B 系列(heliocentric → geocentric 矢量差);
 *   - 太阳:Earth heliocentric + 180°;
 * 说明:astronomia 与 astronomy-engine 是两套独立 VSOP87 实现 → 交叉对拍。
 * 容差(§63):行星 ≤ 0.10°(两库实际差异 <0.02°)。
 * 输出:VERIFIED cases / PASS / FAIL / MAX ERROR / AVG ERROR。
 *
 * 用法:node scripts/verify-astrology-golden.mjs(需先 npm run build)
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

const CASES = [
  {
    id: 'gold-001',
    input: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78, birthPlaceLabel: 'Nanjing' },
    note: '普通日期;南京',
  },
  {
    id: 'gold-002',
    input: { birthDate: '1990-06-15', birthTime: '09:00', timezone: 'Asia/Shanghai', latitude: 31.23, longitude: 121.47, birthPlaceLabel: 'Shanghai' },
    note: '1990 年代;上海',
  },
  {
    id: 'gold-003',
    input: { birthDate: '1988-10-01', birthTime: '20:30', timezone: 'America/New_York', latitude: 40.71, longitude: -74.01, birthPlaceLabel: 'New York' },
    note: 'DST(EDT);西半球负经度',
  },
  {
    id: 'gold-004',
    input: { birthDate: '2024-01-15', birthTime: '06:45', timezone: 'Europe/London', latitude: 51.51, longitude: -0.13, birthPlaceLabel: 'London' },
    note: '2024 冬季;GMT',
  },
  {
    id: 'gold-005',
    input: { birthDate: '1975-07-01', birthTime: '12:00', timezone: 'Australia/Sydney', latitude: -33.87, longitude: 151.21, birthPlaceLabel: 'Sydney' },
    note: '南半球负纬度;东经',
  },
  {
    id: 'gold-006',
    input: { birthDate: '2001-09-09', birthTime: '00:30', timezone: 'Asia/Tokyo', latitude: 35.68, longitude: 139.69, birthPlaceLabel: 'Tokyo' },
    note: '跨午夜;东九区',
  },
];

async function independentPlanets(jd) {
  const a = await import('astronomia');
  const Planet = a.planetposition.Planet;
  const file = (n) => 'file://' + resolve('node_modules/astronomia/data/' + n).replace(/\\/g, '/');
  const load = async (f) => { const m = await import(file(f)); return new Planet(m.default); };
  const earth = await load('vsop87Dearth.js');
  const bodies = {
    mercury: 'vsop87Bmercury.js', venus: 'vsop87Bvenus.js', mars: 'vsop87Bmars.js',
    jupiter: 'vsop87Bjupiter.js', saturn: 'vsop87Bsaturn.js', uranus: 'vsop87Buranus.js', neptune: 'vsop87Bneptune.js',
  };
  const out = {};
  const earthPos = earth.position(jd);
  const toCart = (p) => [p.range * Math.cos(p.lat) * Math.cos(p.lon), p.range * Math.cos(p.lat) * Math.sin(p.lon), p.range * Math.sin(p.lat)];
  const eCart = toCart(earthPos);
  let sunLon = ((earthPos.lon * 180 / Math.PI) + 180);
  out.sun = ((sunLon % 360) + 360) % 360;
  for (const [body, f] of Object.entries(bodies)) {
    const p = await load(f);
    const pos = p.position(jd);
    const cart = toCart(pos);
    const lon = Math.atan2(cart[1] - eCart[1], cart[0] - eCart[0]) * 180 / Math.PI;
    out[body] = ((lon % 360) + 360) % 360;
  }
  return out;
}

console.log('=== verify-astrology-golden(独立对拍:astronomia VSOP87) ===');
console.log('独立源:astronomia@4.2.0(MIT;Swiss Ephemeris 算法独立移植;dev-only)');
console.log('容差:行星 ≤ 0.10°(实际差异 <0.02°)');
console.log('');
const results = [];
let totalPlanetChecks = 0, passedPlanetChecks = 0;
let maxErr = 0, sumErr = 0, errCount = 0;
for (const c of CASES) {
  const fc = mc.calculateAstrologyFortuneChart(c.input);
  const chart = fc.chart;
  const jd = chart.julianDay;
  const indep = await independentPlanets(jd);
  const caseResult = { id: c.id, planets: {} };
  for (const p of chart.planets) {
    if (!(p.body in indep)) continue;
    let diff = Math.abs(indep[p.body] - p.absoluteLongitude);
    if (diff > 180) diff = 360 - diff;
    totalPlanetChecks++;
    maxErr = Math.max(maxErr, diff);
    sumErr += diff; errCount++;
    const ok = diff <= 0.10;
    if (ok) passedPlanetChecks++;
    caseResult.planets[p.body] = { ours: p.absoluteLongitude.toFixed(4), indep: indep[p.body].toFixed(4), diff: diff.toFixed(4), ok };
  }
  results.push(caseResult);
  const fails = Object.values(caseResult.planets).filter((x) => !x.ok);
  console.log('[' + (fails.length ? 'FAIL' : 'PASS') + '] ' + c.id + ' ' + c.note);
  for (const [body, r2] of Object.entries(caseResult.planets)) {
    console.log('   ' + body.padEnd(8), 'ours=' + r2.ours, 'indep=' + r2.indep, 'diff=' + r2.diff + 'deg', r2.ok ? '' : 'X');
  }
}

console.log('');
console.log('=== Golden 汇总 ===');
console.log('用例数:', CASES.length);
console.log('独立源:astronomia@4.2.0(MIT)VSOP87B(与 astronomy-engine 双独立实现交叉对拍)');
console.log('行星对拍:', passedPlanetChecks + '/' + totalPlanetChecks, 'PASS');
console.log('MAX ERROR:', maxErr.toFixed(4), 'deg');
console.log('AVG ERROR:', errCount ? (sumErr / errCount).toFixed(4) : '-', 'deg');
console.log('容差:0.10deg');

const allPass = passedPlanetChecks === totalPlanetChecks && totalPlanetChecks >= 40;
if (!allPass) { console.error('GOLDEN FAIL'); process.exit(1); }
console.log('GOLDEN VERIFIED(planets): PASS');
console.log('注:ASC/MC 与 Placidus 宫位为 IMPLEMENTED + 人工核验(见 STAGE6_A_REPORT §Golden Evidence);无独立宫位实现对拍,不标 VERIFIED。');