/**
 * verify-meihua-engine.mjs — Stage 6-G Meihua Divination Engine 验证(§52/§53)
 * - 8 trigram registry / 64 hexagram registry;divination engine deterministic;
 * - number/time 模式;mod 8/mod 6 规则;动爻/变卦/互卦/体用;divinationId immutable。
 * 用法:node scripts/verify-meihua-engine.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

/** Truth 字段(排除 divinationId/timestamp 身份字段) */
function truthOf(d) {
  return JSON.stringify({
    modeId: d.modeId,
    upper: d.upperTrigram.trigramId,
    lower: d.lowerTrigram.trigramId,
    original: d.originalHexagram.hexagramId,
    moving: d.movingLine,
    changed: d.changedHexagram.hexagramId,
    mutual: d.mutualHexagram.hexagramId,
    body: d.bodyTrigram.trigramId,
    use: d.useTrigram.trigramId,
  });
}

console.log('=== §15/§16:Trigram + Hexagram Registries ===');
await check('8 canonical trigrams,ID 唯一', () => {
  assert.equal(mc.MEIHUA_TRIGRAMS.length, 8);
  assert.equal(new Set(mc.MEIHUA_TRIGRAMS.map((t) => t.trigramId)).size, 8);
  for (const t of mc.MEIHUA_TRIGRAMS) {
    assert.ok(t.canonicalName && t.linePattern.length === 3 && t.element && t.number >= 1 && t.number <= 8);
  }
  assert.equal(mc.getTrigramByNumber(1).trigramId, 'qian');
  assert.equal(mc.getTrigramByNumber(8).trigramId, 'kun');
});
await check('64 canonical hexagrams,ID 唯一,linePattern 合法(§53)', () => {
  assert.equal(mc.MEIHUA_HEXAGRAMS.length, 64);
  assert.equal(new Set(mc.MEIHUA_HEXAGRAMS.map((h) => h.hexagramId)).size, 64);
  for (const h of mc.MEIHUA_HEXAGRAMS) {
    assert.equal(h.linePattern.length, 6);
    assert.ok(h.linePattern.every((x) => x === 0 || x === 1));
    assert.ok(h.number >= 1 && h.number <= 64);
    assert.ok(h.upperTrigram && h.lowerTrigram);
  }
  assert.equal(mc.getHexagramById('hex.1').canonicalName, '乾');
  assert.equal(mc.getHexagramById('hex.2').canonicalName, '坤');
  assert.equal(mc.getHexagramById('hex.64').canonicalName, '未济');
});

console.log('=== §10/§52:Deterministic Divination Engine ===');
await check('number 起卦(123,456)→ 晋/动爻3/旅(确定性 Truth)', () => {
  const d1 = mc.divineByNumber(123, 456);
  const d2 = mc.divineByNumber(123, 456);
  assert.equal(truthOf(d1), truthOf(d2), 'same input → same Truth');
  assert.equal(d1.originalHexagram.canonicalName, '晋');
  assert.equal(d1.upperTrigram.trigramId, 'li');
  assert.equal(d1.lowerTrigram.trigramId, 'kun');
  assert.equal(d1.movingLine, 3);
  assert.equal(d1.changedHexagram.canonicalName, '旅');
  assert.equal(d1.mutualHexagram.canonicalName, '蹇');
  assert.equal(d1.bodyTrigram.trigramId, 'li');
  assert.equal(d1.useTrigram.trigramId, 'kun');
});
await check('mod 8 余 0 → 坤(8)(§14)', () => {
  const d = mc.divineByNumber(8, 8);
  assert.equal(d.upperTrigram.trigramId, 'kun');
  assert.equal(d.lowerTrigram.trigramId, 'kun');
  assert.equal(d.originalHexagram.canonicalName, '坤');
});
await check('mod 6 余 0 → 动爻 6(§14)', () => {
  const d = mc.divineByNumber(6, 6);
  assert.equal(d.movingLine, 6);
});
await check('显式 movingLine(1-6)生效且校验', () => {
  const d = mc.divineByNumber(123, 456, 5);
  assert.equal(d.movingLine, 5);
  assert.throws(() => mc.divineByNumber(1, 2, 7), /非法|movingLine/);
});
await check('time 起卦(农历年支序+月+日+时辰)确定性', () => {
  const d1 = mc.divineByTime('2026-08-15', '16:00');
  const d2 = mc.divineByTime('2026-08-15', '16:00');
  assert.equal(truthOf(d1), truthOf(d2));
  assert.equal(d1.modeId, 'time');
  assert.ok(d1.movingLine >= 1 && d1.movingLine <= 6);
});
await check('变卦 = 本卦 flip 动爻(§18)', () => {
  const d = mc.divineByNumber(123, 456);
  const orig = d.originalHexagram.linePattern;
  const changed = d.changedHexagram.linePattern;
  let diff = 0;
  for (let i = 0; i < 6; i++) if (orig[i] !== changed[i]) diff++;
  assert.equal(diff, 1, 'exactly one line flipped');
  assert.notEqual(orig[d.movingLine - 1], changed[d.movingLine - 1]);
});
await check('互卦 = 本卦 2-4/3-5 爻(§19)', () => {
  const d = mc.divineByNumber(123, 456);
  const p = d.originalHexagram.linePattern;
  const expectedLower = [p[1], p[2], p[3]].join('');
  const expectedUpper = [p[2], p[3], p[4]].join('');
  const mut = d.mutualHexagram;
  const gotLower = mut.linePattern.slice(0, 3).join('');
  const gotUpper = mut.linePattern.slice(3, 6).join('');
  assert.equal(gotLower, expectedLower);
  assert.equal(gotUpper, expectedUpper);
});
await check('体用:动爻在下卦 → 用=下、体=上(§20)', () => {
  const d = mc.divineByNumber(123, 456);
  assert.equal(d.movingLine, 3);
  assert.equal(d.useTrigram.trigramId, d.lowerTrigram.trigramId);
  assert.equal(d.bodyTrigram.trigramId, d.upperTrigram.trigramId);
});
await check('divinationId 存在且唯一(§11)', () => {
  const d1 = mc.divineByNumber(1, 1);
  const d2 = mc.divineByNumber(1, 1);
  assert.ok(d1.divinationId.startsWith('div-'));
  assert.notEqual(d1.divinationId, d2.divinationId);
});
await check('输入校验:非法 mode/数字/动爻被拒(§12)', () => {
  assert.equal(mc.validateMeihuaInput({ modeId: 'celtic' }).ok, false);
  assert.equal(mc.validateMeihuaInput({ modeId: 'number', numberA: 0, numberB: 1 }).ok, false);
  assert.equal(mc.validateMeihuaInput({ modeId: 'number', numberA: 1.5, numberB: 1 }).ok, false);
  assert.equal(mc.validateMeihuaInput({ modeId: 'time', date: '2026-02-30', time: '10:00' }).ok, false);
  assert.equal(mc.validateMeihuaInput({ modeId: 'time', date: '2026-08-15', time: '25:00' }).ok, false);
});
await check('Feature Extractor 确定性 + 白名单(§23/§24)', () => {
  const d = mc.divineByNumber(123, 456);
  const f = mc.extractMeihuaFeatures(d);
  const f2 = mc.extractMeihuaFeatures(mc.divineByNumber(123, 456));
  assert.equal(JSON.stringify(f), JSON.stringify(f2));
  for (const want of ['meihua.upper_trigram','meihua.lower_trigram','meihua.original_hexagram','meihua.moving_line','meihua.changed_hexagram','meihua.body_trigram','meihua.use_trigram','meihua.element_relation']) {
    assert.ok(f.featureIds.includes(want), 'missing ' + want);
  }
  for (const fid of f.featureIds) {
    assert.ok(!fid.startsWith('astrology.') && !fid.startsWith('bazi.') && !fid.startsWith('liuren.') && !fid.startsWith('tarot.'), fid);
  }
});

console.log('');
console.log('verify-meihua-engine: ' + passed + ' checks PASS');
if (passed < 13) { console.error('FAIL'); process.exit(1); }
console.log('MEIHUA ENGINE VERIFY PASS');