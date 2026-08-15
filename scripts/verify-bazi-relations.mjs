/**
 * verify-bazi-relations.mjs — 地支结构关系 Calculator 验证(Stage 5-C,确定性,§59-61)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed += 1; console.log(`  ✓ ${name}`); }
const has = (rels, type, branches) => rels.some((r) => r.type === type && r.branches.join('') === [...branches].sort((a, b) => '子丑寅卯辰巳午未申酉戌亥'.indexOf(a) - '子丑寅卯辰巳午未申酉戌亥'.indexOf(b)).join(''));

console.log('验证全部关系组合...');
await check('六合 6 组全部识别', () => {
  for (const [a, b] of [['子','丑'],['寅','亥'],['卯','戌'],['辰','酉'],['巳','申'],['午','未']]) {
    assert.ok(has(mc.calculateBranchRelations([a, b]), 'combination', [a, b]), a + b);
  }
});
await check('六冲 6 组全部识别', () => {
  for (const [a, b] of [['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']]) {
    assert.ok(has(mc.calculateBranchRelations([a, b]), 'clash', [a, b]), a + b);
  }
});
await check('三合 4 局 + 三会 4 局', () => {
  assert.ok(has(mc.calculateBranchRelations(['申','子','辰']), 'triad', ['申','子','辰']));
  assert.ok(has(mc.calculateBranchRelations(['亥','卯','未']), 'triad', ['亥','卯','未']));
  assert.ok(has(mc.calculateBranchRelations(['寅','午','戌']), 'triad', ['寅','午','戌']));
  assert.ok(has(mc.calculateBranchRelations(['巳','酉','丑']), 'triad', ['巳','酉','丑']));
  assert.ok(has(mc.calculateBranchRelations(['寅','卯','辰']), 'triad-gathering', ['寅','卯','辰']));
  assert.ok(has(mc.calculateBranchRelations(['巳','午','未']), 'triad-gathering', ['巳','午','未']));
});
await check('刑(结构组合)识别', () => {
  assert.ok(has(mc.calculateBranchRelations(['子','卯']), 'punishment', ['子','卯']));
  assert.ok(has(mc.calculateBranchRelations(['寅','巳']), 'punishment', ['寅','巳']));
  assert.ok(has(mc.calculateBranchRelations(['丑','戌']), 'punishment', ['丑','戌']));
  assert.ok(has(mc.calculateBranchRelations(['辰','辰']), 'punishment', ['辰','辰']));
});
await check('害 6 组 + 破 6 组', () => {
  for (const [a, b] of [['子','未'],['丑','午'],['寅','巳'],['卯','辰'],['申','亥'],['酉','戌']]) {
    assert.ok(has(mc.calculateBranchRelations([a, b]), 'harm', [a, b]), a + b);
  }
  for (const [a, b] of [['子','酉'],['丑','辰'],['寅','亥'],['卯','午'],['巳','申'],['未','戌']]) {
    assert.ok(has(mc.calculateBranchRelations([a, b]), 'break', [a, b]), a + b);
  }
});
await check('双向一致(子-丑 == 丑-子,§60)', () => {
  const ab = mc.calculateBranchRelations(['子','丑']);
  const ba = mc.calculateBranchRelations(['丑','子']);
  assert.equal(JSON.stringify(ab), JSON.stringify(ba));
});
await check('False Positive:不构成关系的地支对不误报(§61)', () => {
  const pairs = [['子','寅'],['丑','卯'],['辰','申'],['酉','巳'],['午','戌'],['亥','未']];
  for (const [a, b] of pairs) {
    const rels = mc.calculateBranchRelations([a, b]);
    assert.equal(rels.length, 0, a + b + ' 不应报关系: ' + JSON.stringify(rels));
  }
});
await check('关系 Evidence 条目生成(§17)', () => {
  const rels = mc.calculateBranchRelations(['子','午']);
  const ev = mc.relationsEvidence(rels);
  assert.ok(ev.length >= 1);
  assert.ok(ev[0].rule.includes('六冲'));
  assert.ok(ev[0].source.length > 0);
});
await check('ruleId + sourceRef 存在(§17)', () => {
  const rels = mc.calculateBranchRelations(['申','子','辰']);
  for (const r of rels) {
    assert.ok(r.ruleId.startsWith('bazi.relation.'));
    assert.ok(r.sourceRef.length > 0);
    assert.equal(r.status, 'structural');
  }
});

console.log(`\n全部通过:${passed} 项 ✓`);
