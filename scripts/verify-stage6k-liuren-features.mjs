/**
 * verify-stage6k-liuren-features.mjs(Stage 6-K,WP-D,§25-31)
 * - 六亲 deterministic(ADR-016;§26-28);
 * - 旬空 deterministic(§31;已知用例);
 * - 三传天将(§30);
 * - LIUQIN_CONFLICT / TRANSMISSION_GENERAL_CONFLICT 守卫(fail closed)。
 * 用法:node scripts/verify-stage6k-liuren-features.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const { liuqinOfElementPair, xunkongOfDay, calculateLiurenFortuneChart, extractLiurenFeatures, relationOfFiveElements } = mc;

console.log('=== §26-28:六亲 convention(ADR-016) ===');
await check('六亲表:同我=兄弟', () => {
  assert.equal(liuqinOfElementPair('metal', 'metal'), '兄弟');
});
await check('六亲表:我生=子孙(金生水)', () => {
  assert.equal(liuqinOfElementPair('metal', 'water'), '子孙');
});
await check('六亲表:生我=父母(土生金)', () => {
  assert.equal(liuqinOfElementPair('metal', 'earth'), '父母');
});
await check('六亲表:我克=妻财(金克木)', () => {
  assert.equal(liuqinOfElementPair('metal', 'wood'), '妻财');
});
await check('六亲表:克我=官鬼(火克金)', () => {
  assert.equal(liuqinOfElementPair('metal', 'fire'), '官鬼');
});
await check('六亲与 relationOfFiveElements 全元素对一致(唯一函数)', () => {
  const els = ['wood', 'fire', 'earth', 'metal', 'water'];
  const expect = {
    SAME: '兄弟', GENERATES: '子孙', GENERATED_BY: '父母', CONTROLS: '妻财', CONTROLLED_BY: '官鬼',
  };
  for (const a of els) for (const b of els) {
    assert.equal(liuqinOfElementPair(a, b), expect[relationOfFiveElements(a, b)], a + '/' + b);
  }
});

console.log('=== §31:旬空(ADR-016;已知用例) ===');
await check('甲子日 → 旬首子,空戌亥', () => {
  const x = xunkongOfDay('甲', '子');
  assert.equal(x.xunStart, '子');
  assert.deepEqual(x.voidBranches, ['戌', '亥']);
});
await check('辛酉日(甲寅旬)→ 空子丑', () => {
  const x = xunkongOfDay('辛', '酉');
  assert.equal(x.xunStart, '寅');
  assert.deepEqual(x.voidBranches, ['子', '丑']);
});
await check('甲午日 → 空辰巳', () => {
  const x = xunkongOfDay('甲', '午');
  assert.equal(x.xunStart, '午');
  assert.deepEqual(x.voidBranches, ['辰', '巳']);
});
await check('癸亥日(甲寅旬)→ 空子丑', () => {
  const x = xunkongOfDay('癸', '亥');
  assert.deepEqual(x.voidBranches, ['子', '丑']);
});

console.log('=== Feature 层:liuqin/transmissionGenerals/xunkong ===');
const fc = calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' });
const f = extractLiurenFeatures(fc.chart);
await check('featureIds 含 liuqin/transmission_generals/xunkong', () => {
  for (const id of ['liuren.liuqin', 'liuren.transmission_generals', 'liuren.xunkong']) assert.ok(f.featureIds.includes(id), id);
});
await check('辛酉日三传六亲:午=官鬼(火克金),辰=父母(土生金),寅=妻财(金克木)', () => {
  const t = f.liuqin.transmissions;
  assert.equal(t[0].branch, '午');
  assert.equal(t[0].liuqin, '官鬼');
  assert.equal(t[1].branch, '辰');
  assert.equal(t[1].liuqin, '父母');
  assert.equal(t[2].branch, '寅');
  assert.equal(t[2].liuqin, '妻财');
});
await check('三传天将来自确定性布将(每传有 general 或 null)', () => {
  assert.equal(f.transmissionGenerals.length, 3);
  for (const g of f.transmissionGenerals) assert.equal(g.branch.length, 1);
});
await check('旬空 Feature:辛酉日空子丑,三传落空标志正确(午/辰/寅 均不空)', () => {
  assert.equal(f.xunkong.xunStart, '寅');
  assert.deepEqual(f.xunkong.voidBranches, ['子', '丑']);
  assert.equal(f.xunkong.initialVoid, false);
  assert.equal(f.xunkong.middleVoid, false);
  assert.equal(f.xunkong.finalVoid, false);
});

console.log('=== §29/§58:六亲/天将守卫(fail closed) ===');
const base = {
  method: 'liuren', chartId: 't', mode: 'concise',
  summary: { key: 's', title: '摘要', content: '', featureIds: ['liuren.four_lessons'], ruleIds: [], chartRefs: [] },
  structure: [], transmissionsSection: { key: 'tt', title: '三传', content: '', featureIds: ['liuren.three_transmissions'], ruleIds: [], chartRefs: [] },
  limitations: [], warnings: [],
};
const make = (content) => ({ ...base, transmissionsSection: { ...base.transmissionsSection, content } });
await check('初传官鬼(正确)→ 无 error', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, make('初传午火为官鬼。'));
  assert.ok(!issues.some((i) => i.severity === 'error'), JSON.stringify(issues));
});
await check('初传为父母(错误,实际官鬼)→ LIUQIN_CONFLICT', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, make('初传午火为父母。'));
  assert.ok(issues.some((i) => i.code === 'LIUQIN_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('末传为子孙(错误,实际妻财)→ LIUQIN_CONFLICT', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, make('末传寅木为子孙。'));
  assert.ok(issues.some((i) => i.code === 'LIUQIN_CONFLICT'), JSON.stringify(issues));
});
await check('初传天将错误 → TRANSMISSION_GENERAL_CONFLICT', () => {
  const real = f.transmissionGenerals[0].general ?? '贵人';
  const fake = real === '白虎' ? '朱雀' : '白虎';
  const issues = ic.checkLiurenConsistency(fc.chart, f, make('初传临' + fake + '。'));
  assert.ok(issues.some((i) => i.code === 'TRANSMISSION_GENERAL_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('八字十神术语(比肩)→ UNSUPPORTED_FACT_CLAIM error', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, make('申金为比肩。'));
  assert.ok(issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
});
await check('应期术语 → UNSUPPORTED_FACT_CLAIM error', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, make('此课应期在三个月内。'));
  assert.ok(issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
});

console.log('');
console.log('verify-stage6k-liuren-features: ' + passed + ' checks PASS');
if (passed < 20) { console.error('FAIL'); process.exit(1); }
console.log('LIUREN 6K FEATURES PASS');
