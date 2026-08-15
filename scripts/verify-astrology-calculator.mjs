/**
 * verify-astrology-calculator.mjs — Stage 6-A Calculator 验证(确定性,§101-102)
 *
 * 覆盖:input validation / UTC normalization / Julian day / 10 planets / longitude range /
 *       sign mapping / ASC / MC / 12 houses / house numbering / planet house assignment /
 *       aspects / aspect uniqueness / orb boundaries / provenance / determinism / error behavior。
 * 用法:node scripts/verify-astrology-calculator.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log('  ✓ ' + name);
}

const INPUT = {
  birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai',
  latitude: 32.06, longitude: 118.78, birthPlaceLabel: 'Nanjing',
};

console.log('验证输入校验(§56/§102)...');
await check('非法 datetime 拒绝', () => {
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, birthDate: 'bad' }));
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, birthTime: '25:99' }));
});
await check('非法 timezone 拒绝', () => {
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, timezone: 'Mars/Olympus' }));
});
await check('非法坐标拒绝(lat/lon 范围,§32)', () => {
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, latitude: 91 }));
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, latitude: -91 }));
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, longitude: 181 }));
});
await check('DST 不存在时间拒绝(§31)', () => {
  assert.throws(() => mc.calculateAstrologyFortuneChart({ birthDate: '2024-03-10', birthTime: '02:30', timezone: 'America/New_York', latitude: 40.7, longitude: -74 }));
});
await check('DST 歧义时间拒绝(§30)', () => {
  assert.throws(() => mc.calculateAstrologyFortuneChart({ birthDate: '2024-11-03', birthTime: '01:30', timezone: 'America/New_York', latitude: 40.7, longitude: -74 }));
});
await check('超范围日期拒绝(§59)', () => {
  assert.throws(() => mc.calculateAstrologyFortuneChart({ ...INPUT, birthDate: '1500-01-01' }));
});

console.log('验证 UTC 归一化与 Julian Day(§29/§34)...');
const fc = mc.calculateAstrologyFortuneChart(INPUT);
const c = fc.chart;
await check('Shanghai 13:30 → UTC 05:30', () => {
  assert.equal(c.utcInstant, '2004-03-02T05:30:00.000Z');
});
await check('Julian Day ≈ 2453066.7292', () => {
  assert.ok(Math.abs(c.julianDay - 2453066.7292) < 0.001);
});
await check('provenance: engine/version/convention(§51)', () => {
  assert.equal(c.conventions.engine, 'astronomy-engine');
  assert.equal(c.conventions.zodiac, 'tropical');
  assert.equal(c.conventions.houseSystem, 'placidus');
  assert.equal(c.conventions.chartType, 'natal');
  assert.ok(c.conventions.engineVersion.includes('astronomy-engine'));
  assert.equal(c.conventions.polarFallbackUsed, false);
});

console.log('验证行星(§14/§22-24)...');
await check('10 星全部存在', () => {
  const bodies = c.planets.map((p) => p.body).sort();
  assert.deepEqual(bodies, ['jupiter', 'mars', 'mercury', 'moon', 'neptune', 'pluto', 'saturn', 'sun', 'uranus', 'venus'].sort());
});
await check('黄经范围 0≤lon<360', () => {
  for (const p of c.planets) assert.ok(p.absoluteLongitude >= 0 && p.absoluteLongitude < 360);
});
await check('sign 映射正确(§22)', () => {
  const sun = c.planets.find((p) => p.body === 'sun');
  assert.equal(sun.sign, 'pisces');
  assert.ok(sun.degreeWithinSign >= 0 && sun.degreeWithinSign < 30);
  // 2004-03-02 太阳 ≈ 双鱼 11.98°
  assert.ok(Math.abs(sun.degreeWithinSign - 11.976) < 0.1);
});
await check('逆行确定性(§21;jupiter R)', () => {
  const jup = c.planets.find((p) => p.body === 'jupiter');
  assert.equal(jup.retrograde, true);
  assert.ok(jup.speedLongitude < 0);
});

console.log('验证角度(§15/§41)...');
await check('ASC ≈ 巨蟹 15.39°(6-A.1 修复:旧公式 180° 错误,现与 Swiss Ephemeris 一致)', () => {
  assert.equal(c.angles.ascendant.sign, 'cancer');
  assert.ok(Math.abs(c.angles.ascendant.degreeWithinSign - 15.391) < 0.1);
});
await check('MC ≈ 白羊 1.77°', () => {
  assert.equal(c.angles.midheaven.sign, 'aries');
  assert.ok(Math.abs(c.angles.midheaven.degreeWithinSign - 1.772) < 0.1);
});

console.log('验证宫位(§16/§42/§43)...');
await check('12 宫完整且唯一(1..12)', () => {
  const nums = c.houses.map((h) => h.houseNumber).sort((a, b) => a - b);
  assert.deepEqual(nums, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});
await check('ASC=1 宫 MC=10 宫(DSC=7 IC=4;6-A.1 修复)', () => {
  const h1 = c.houses.find((h) => h.houseNumber === 1);
  const h10 = c.houses.find((h) => h.houseNumber === 10);
  const h7 = c.houses.find((h) => h.houseNumber === 7);
  const h4 = c.houses.find((h) => h.houseNumber === 4);
  assert.ok(Math.abs(h1.absoluteLongitude - c.angles.ascendant.absoluteLongitude) < 1e-6);
  assert.ok(Math.abs(h10.absoluteLongitude - c.angles.midheaven.absoluteLongitude) < 1e-6);
  assert.ok(Math.abs(norm2(h7.absoluteLongitude) - norm2(c.angles.ascendant.absoluteLongitude + 180)) < 1e-6);
  assert.ok(Math.abs(norm2(h4.absoluteLongitude) - norm2(c.angles.midheaven.absoluteLongitude + 180)) < 1e-6);
  function norm2(d) { return ((d % 360) + 360) % 360; }
});
await check('行星入宫合法(1..12,§43)', () => {
  for (const p of c.planets) assert.ok(p.house >= 1 && p.house <= 12);
  // 太阳(双鱼 11.98°)入宫合法(1..12)
  const sun = c.planets.find((p) => p.body === 'sun');
  assert.ok(sun.house >= 1 && sun.house <= 12);
});

console.log('验证相位(§18-19/§44-48)...');
await check('5 major 相位集合合法', () => {
  for (const a of c.aspects) {
    assert.ok(['conjunction', 'opposition', 'trine', 'square', 'sextile'].includes(a.type));
    assert.ok(a.actualSeparation >= 0 && a.actualSeparation <= 180);
    assert.ok(a.orb >= 0);
  }
});
await check('相位 pair 唯一(§45;无 Sun-Moon 与 Moon-Sun 重复)', () => {
  const seen = new Set();
  for (const a of c.aspects) {
    const key = [a.bodyA, a.bodyB].sort().join('-');
    assert.ok(!seen.has(key), 'dup pair ' + key);
    seen.add(key);
  }
});
await check('angular separation 正确处理 359/1 → 2(§46)', () => {
  const sep = mc.angularSeparation(359, 1);
  assert.ok(Math.abs(sep - 2) < 1e-9);
});
await check('orb 边界(§70):orb<=allowed 命中,orb>allowed 排除', () => {
  // 直接用 aspectBetween
  const hit = mc.aspectBetween(0, 5); // 5° < 8° conj orb → conjunction
  assert.ok(hit && hit.type === 'conjunction');
  const miss = mc.aspectBetween(0, 9); // 9° > 8° → none
  assert.equal(miss, null);
});
await check('aspect 排序确定性(§48)', () => {
  const fc2 = mc.calculateAstrologyFortuneChart(INPUT);
  assert.equal(JSON.stringify(fc2.chart.aspects), JSON.stringify(c.aspects));
});

console.log('验证确定性(§90/§102)...');
await check('100 次运行完全一致', () => {
  const first = JSON.stringify(mc.calculateAstrologyFortuneChart(INPUT).chart);
  for (let i = 0; i < 100; i++) {
    assert.equal(JSON.stringify(mc.calculateAstrologyFortuneChart(INPUT).chart), first);
  }
});
await check('FortuneChart<AstrologyChartData> 契约(§52/§97)', () => {
  assert.equal(fc.method, 'astrology');
  assert.ok(fc.id.startsWith('astrology-'));
  assert.ok(Array.isArray(fc.evidence) && fc.evidence.length >= 10);
  assert.ok(fc.chart.conventions.supportedDateRange.from === '1600-01-01');
});

console.log('验证高纬(§17/§67/§122)...');
await check('Placidus 高纬不静默 fallback(§17 决策 A)', () => {
  let err = null;
  try {
    mc.calculateAstrologyFortuneChart({ birthDate: '2024-07-01', birthTime: '12:00', timezone: 'Europe/Oslo', latitude: 69.65, longitude: 18.96 });
  } catch (e) { err = e.message; }
  assert.ok(err && err.includes('HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE'), 'got: ' + err);
});

console.log('');
console.log('verify-astrology-calculator: ' + passed + ' checks PASS');
if (passed < 25) {
  console.error('FAIL: 断言数量异常');
  process.exit(1);
}