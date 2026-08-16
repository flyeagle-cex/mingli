/**
 * verify-liuren-element-relations.mjs(Stage 6-J,WP-F/G,§26-33)
 * - relationOfFiveElements 冻结表(§27/§28);
 * - 三传/四课确定性关系 Feature(§29/§30);
 * - ELEMENT_RELATION_CONFLICT 守卫(§32/§33:fail closed)。
 * 用法:node scripts/verify-liuren-element-relations.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const { relationOfFiveElements, calculateLiurenFortuneChart } = mc;

console.log('=== §27/§28:五行相生相克表冻结 ===');
const GENERATES = [['wood', 'fire'], ['fire', 'earth'], ['earth', 'metal'], ['metal', 'water'], ['water', 'wood']];
for (const [a, b] of GENERATES) {
  await check('相生 ' + a + ' → ' + b, () => {
    assert.equal(relationOfFiveElements(a, b), 'GENERATES', a + '生' + b);
    assert.equal(relationOfFiveElements(b, a), 'GENERATED_BY', b + '被' + a + '生');
  });
}
const CONTROLS = [['wood', 'earth'], ['earth', 'water'], ['water', 'fire'], ['fire', 'metal'], ['metal', 'wood']];
for (const [a, b] of CONTROLS) {
  await check('相克 ' + a + ' → ' + b, () => {
    assert.equal(relationOfFiveElements(a, b), 'CONTROLS', a + '克' + b);
    assert.equal(relationOfFiveElements(b, a), 'CONTROLLED_BY', b + '被' + a + '克');
  });
}
await check('同五行 → SAME', () => {
  for (const e of ['wood', 'fire', 'earth', 'metal', 'water']) assert.equal(relationOfFiveElements(e, e), 'SAME');
});
await check('冻结表与 liuren elementGenerates/elementControls 一致(无漂移)', () => {
  const els = ['wood', 'fire', 'earth', 'metal', 'water'];
  for (const a of els) for (const b of els) {
    const g = mc.elementGenerates(a, b);
    const c = mc.elementControls(a, b);
    assert.equal(relationOfFiveElements(a, b) === 'GENERATES', g, a + b);
    assert.equal(relationOfFiveElements(a, b) === 'CONTROLS', c, a + b);
  }
});

console.log('=== §29/§30:三传/四课关系 Feature(程序化) ===');
const fc = calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' });
const f = mc.extractLiurenFeatures(fc.chart);
await check('featureIds 含 transmission_relations/lesson_relations', () => {
  assert.ok(f.featureIds.includes('liuren.transmission_relations'));
  assert.ok(f.featureIds.includes('liuren.lesson_relations'));
});
await check('三传关系:午→辰 GENERATES(午火生辰土)', () => {
  assert.equal(f.threeTransmissions.initial, '午');
  assert.equal(f.threeTransmissions.middle, '辰');
  const r = f.transmissionRelations[0];
  assert.equal(r.from, '午'); assert.equal(r.to, '辰');
  assert.equal(r.relation, 'GENERATES', '午火生辰土');
});
await check('三传关系:辰→寅 CONTROLLED_BY(寅木克辰土,不是辰土生寅木)', () => {
  const r = f.transmissionRelations[1];
  assert.equal(r.from, '辰'); assert.equal(r.to, '寅');
  assert.equal(r.relation, 'CONTROLLED_BY', '寅木克辰土');
});
await check('四课关系:每课均有 upper/lower 五行与确定性 relation', () => {
  assert.equal(f.lessonRelations.length, 4);
  for (const r of f.lessonRelations) {
    assert.ok(['upper_generates_lower', 'lower_generates_upper', 'upper_controls_lower', 'lower_controls_upper', 'same', 'none'].includes(r.direction));
    assert.equal(relationOfFiveElements(r.upperElement, r.lowerElement), r.relation);
  }
});
await check('任意支对关系可确定性推导(全 12 支两两)', () => {
  const BRANCH_ELEMENT = mc.BRANCH_ELEMENT;
  const branches = Object.keys(BRANCH_ELEMENT);
  for (const a of branches) for (const b of branches) {
    const r = relationOfFiveElements(BRANCH_ELEMENT[a], BRANCH_ELEMENT[b]);
    assert.ok(['GENERATES', 'GENERATED_BY', 'CONTROLS', 'CONTROLLED_BY', 'SAME'].includes(r), a + b);
  }
});

console.log('=== §32/§33:ELEMENT_RELATION_CONFLICT 守卫(fail closed) ===');
const base = {
  method: 'liuren', chartId: 't', mode: 'concise',
  summary: { key: 's', title: '摘要', content: '', featureIds: ['liuren.four_lessons'], ruleIds: [], chartRefs: [] },
  structure: [], transmissionsSection: { key: 'tt', title: '三传', content: '', featureIds: ['liuren.three_transmissions'], ruleIds: [], chartRefs: [] },
  limitations: [], warnings: [],
};
const makeInterp = (content) => ({ ...base, transmissionsSection: { ...base.transmissionsSection, content } });

await check('错误关系 "辰土生寅木" → error(实际寅木克辰土)', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('辰土生寅木,构成相生脉络。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('错误关系 "戌土克申金" → error(实际土生金)', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('戌土克申金。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('错误关系 "酉金克未土" → error(实际土生金)', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('酉金克未土。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('错误关系 "申金生午火" → error(实际火克金)', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('申金生午火。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('错误关系 "未土生巳火" → error(实际火生土)', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('未土生巳火。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('错误五行标注 "午土" → error(午属火)', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('午土生辰土。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('正确关系 "午火生辰土" / "寅木克辰土" → 无 error', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('午火生辰土,寅木克辰土。'));
  assert.ok(!issues.some((i) => i.severity === 'error'), JSON.stringify(issues));
});
await check('无生克描述的普通解读 → 无 error', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, makeInterp('初传为午,中传为辰,末传为寅。'));
  assert.ok(!issues.some((i) => i.severity === 'error'), JSON.stringify(issues));
});

console.log('');
console.log('verify-liuren-element-relations: ' + passed + ' checks PASS');
if (passed < 18) { console.error('FAIL'); process.exit(1); }
console.log('LIUREN ELEMENT RELATIONS PASS');
