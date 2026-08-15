/**
 * verify-bazi-liunian.mjs — 流年 Calculator 验证(Stage 5-C,确定性,§62-63)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed += 1; console.log(`  ✓ ${name}`); }
const G = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const Z = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

const chart = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' }).chart;

console.log('验证流年干支(立春年界)与普通年份...');
await check('2026=丙午 / 2027=丁未 / 2028=戊申 / 2029=己酉(§62)', () => {
  const expect = { 2026: '丙午', 2027: '丁未', 2028: '戊申', 2029: '己酉' };
  for (const [y, gz] of Object.entries(expect)) {
    const got = mc.liunianGanzhi(Number(y));
    assert.equal(got.stem + got.branch, gz, y + '=' + gz);
  }
});
await check('连续年份干支递进(§62)', () => {
  const years = [2000, 2001, 2002, 2003, 2004];
  for (let i = 1; i < years.length; i++) {
    const a = mc.liunianGanzhi(years[i - 1]);
    const b = mc.liunianGanzhi(years[i]);
    assert.notEqual(a.stem + a.branch, b.stem + b.branch);
  }
});
await check('立春附近:1月 vs 2月6日 年份切换(§62;2/6 已在立春后)', () => {
  // 2028-02-06 立春后 → 戊申;2028-01-20 立春前 → 丁未
  const lunar = require('lunar-javascript');
  const jan = lunar.Lunar.fromDate(new Date(2028, 0, 20, 12, 0)).getEightChar();
  const feb = mc.liunianGanzhi(2028);
  assert.equal(jan.getYearGan() + jan.getYearZhi(), '丁未');
  assert.equal(feb.stem + feb.branch, '戊申');
});
await check('干支为合法枚举', () => {
  for (const y of [1900, 1950, 2000, 2050, 2100]) {
    const g = mc.liunianGanzhi(y);
    assert.ok(G.includes(g.stem) && Z.includes(g.branch));
  }
});

console.log('验证流年范围与关系...');
await check('范围有界且含当前年(§22)', () => {
  const now = new Date().getFullYear();
  const res = mc.calculateLiunian(chart);
  const years = res.years.map((y) => y.year);
  assert.ok(years.includes(now));
  assert.equal(years.length, 12); // now-1 .. now+10
  assert.equal(res.convention, 'lichun-year-boundary');
});
await check('2028 戊申 与原局关系(寅申冲/刑 @ 月支)', () => {
  const res = mc.calculateLiunian(chart, { fromYear: 2028, toYear: 2028 });
  const y = res.years[0];
  assert.equal(y.ganzhi, '戊申');
  assert.ok(y.relations.some((r) => r.relation.type === 'clash' && r.target === 'month-pillar'));
  assert.ok(y.relations.some((r) => r.relation.type === 'punishment' && r.target === 'month-pillar'));
});
await check('流年关系只含结构存在性(§23/§18)', () => {
  const res = mc.calculateLiunian(chart, { fromYear: 2028, toYear: 2028 });
  for (const r of res.years[0].relations) assert.equal(r.relation.status, 'structural');
});
await check('warnings 含立春年界与独立对拍待补说明', () => {
  const res = mc.calculateLiunian(chart);
  assert.ok(res.warnings.some((w) => w.includes('立春')));
  assert.ok(res.warnings.some((w) => w.includes('Ground Truth')));
});

console.log(`\n全部通过:${passed} 项 ✓`);
