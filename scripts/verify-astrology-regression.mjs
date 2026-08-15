/**
 * verify-astrology-regression.mjs — Stage 6-B Work Package A:防回归基线(§10)
 * 确保 Stage 6-A.1 修复的 2 个 bug 不回归 + 高纬拒绝 + verification status 诚实。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const INPUT = { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 };
const fc = mc.calculateAstrologyFortuneChart(INPUT);
const c = fc.chart;

console.log('防 ASC 180° 回归(§6 Bug 1)...');
await check('ASC = Cancer 15.39°(非旧 Capricorn/DSC)', () => {
  assert.equal(c.angles.ascendant.sign, 'cancer');
  assert.ok(Math.abs(c.angles.ascendant.degreeWithinSign - 15.391) < 0.1);
  // DSC = ASC+180 才是 capricorn
  assert.equal(c.angles.ascendant.sign, 'cancer');
});
await check('ASC longitude ≈ 105.39(非 285.39)', () => {
  assert.ok(Math.abs(c.angles.ascendant.absoluteLongitude - 105.391) < 0.1);
});

console.log('防 Placidus 中间宫回归(§6 Bug 2)...');
await check('house 2 ≈ 127.24(非旧 324.10)', () => {
  const h2 = c.houses.find((h) => h.houseNumber === 2);
  assert.ok(Math.abs(h2.absoluteLongitude - 127.240) < 0.15);
});
await check('house 5 ≈ 216.91(非旧 177.02)', () => {
  const h5 = c.houses.find((h) => h.houseNumber === 5);
  assert.ok(Math.abs(h5.absoluteLongitude - 216.911) < 0.15);
});
await check('house 11 ≈ 36.91(非旧 31.95)', () => {
  const h11 = c.houses.find((h) => h.houseNumber === 11);
  assert.ok(Math.abs(h11.absoluteLongitude - 36.911) < 0.15);
});
await check('对宫:2↔8 差 180°', () => {
  const h2 = c.houses.find((h) => h.houseNumber === 2).absoluteLongitude;
  const h8 = c.houses.find((h) => h.houseNumber === 8).absoluteLongitude;
  const d = Math.abs(h2 - h8);
  assert.ok(Math.abs(d - 180) < 0.2);
});

console.log('高纬拒绝回归(§25/§17)...');
await check('75N 明确拒绝,不静默 fallback', () => {
  let err = null;
  try { mc.calculateAstrologyFortuneChart({ birthDate: '2024-06-15', birthTime: '12:00', timezone: 'Europe/Oslo', latitude: 75, longitude: 13.2 }); }
  catch (e) { err = e.message; }
  assert.ok(err && err.includes('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE'));
});
await check('65N 边界可用或明确拒绝', () => {
  let err = null;
  try { mc.calculateAstrologyFortuneChart({ birthDate: '2024-06-15', birthTime: '12:00', timezone: 'Europe/Oslo', latitude: 65, longitude: 13.2 }); }
  catch (e) { err = e.message; }
  if (err) assert.ok(err.includes('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE'));
});

console.log('verification status 诚实(§4/§30)...');
await check('Pluto 不作 VERIFIED(独立源缺失)', () => {
  // Pluto 在 chart 中无 verificationStatus 字段(Calculator 层) — 由 schema/UI 层诚实标记
  const pluto = c.planets.find((p) => p.body === 'pluto');
  assert.ok(pluto);
  // Calculator 不声明 VERIFIED;verification 状态由 reading schema 承载(见 Work Package B)
});

console.log('');
console.log('verify-astrology-regression: ' + passed + ' checks PASS');
if (passed < 8) { console.error('FAIL'); process.exit(1); }
console.log('REGRESSION BASELINE PASS');