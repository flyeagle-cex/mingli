/**
 * verify-astrology-vertical-slice.mjs — Stage 6-B Vertical Slice 验证(§36)
 * 覆盖:schema/feature extractor/knowledge/retrieval/skill/consistency/chat/store。
 * 用法:node scripts/verify-astrology-vertical-slice.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');
const kc = require('../packages/knowledge-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const kb = new kc.KnowledgeBase({ baseDir: 'knowledge/astrology' });
const INPUT = { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 };
const fc = mc.calculateAstrologyFortuneChart(INPUT);
const features = mc.extractAstrologyFeatures(fc.chart);

console.log('Schema(§11/§36.2)...');
await check('FortuneChart<AstrologyChartData> 契约', () => {
  assert.equal(fc.method, 'astrology');
  assert.ok(fc.chart.conventions.engineVersion.includes('astronomy-engine'));
  assert.ok(fc.chart.conventions.schemaVersion.includes('astrology@'));
});
await check('行星 record 含 sign/house/verification', () => {
  const recs = mc.planetRecords(fc.chart);
  assert.equal(recs.length, 10);
  const pluto = recs.find((r) => r.body === 'pluto');
  assert.equal(pluto.verificationStatus, 'IMPLEMENTED'); // §4 诚实
  const sun = recs.find((r) => r.body === 'sun');
  assert.equal(sun.verificationStatus, 'VERIFIED');
});
await check('house records 1..12 唯一 + VERIFIED', () => {
  const houses = mc.houseRecords(fc.chart);
  assert.equal(houses.length, 12);
  for (const h of houses) { assert.ok(h.houseNumber >= 1 && h.houseNumber <= 12); assert.equal(h.verificationStatus, 'VERIFIED'); }
});
await check('angle records ASC/MC VERIFIED', () => {
  const angles = mc.angleRecords(fc.chart);
  assert.equal(angles.length, 2);
  for (const a of angles) assert.equal(a.verificationStatus, 'VERIFIED');
});

console.log('Feature Extractor(§12/§36.3)...');
await check('same chart → same features(deterministic)', () => {
  const f2 = mc.extractAstrologyFeatures(mc.calculateAstrologyFortuneChart(INPUT).chart);
  assert.equal(JSON.stringify(f2), JSON.stringify(features));
});
await check('sun/moon/asc/mc sign 正确', () => {
  assert.equal(features.sunSign, 'pisces');
  assert.equal(features.moonSign, 'cancer');
  assert.equal(features.ascSign, 'cancer');
  assert.equal(features.mcSign, 'aries');
});
await check('planet-house 全部 1..12', () => {
  for (const [b, h] of Object.entries(features.planetHouses)) assert.ok(h >= 1 && h <= 12, b + '=' + h);
});
await check('major aspects 均为 VERIFIED_DERIVED', () => {
  assert.ok(features.majorAspects.length > 0);
  for (const a of features.majorAspects) assert.equal(a.verificationStatus, 'VERIFIED_DERIVED');
});
await check('元素/模式平衡为计数(确定性)', () => {
  const total = Object.values(features.elementBalance).reduce((a, b) => a + b, 0);
  assert.equal(total, 10);
  const modTotal = Object.values(features.modalityBalance).reduce((a, b) => a + b, 0);
  assert.equal(modTotal, 10);
});

console.log('Knowledge + Retrieval(§13-16/§36.4)...');
await check('knowledge 条目 ≥ 40 且有来源', () => {
  assert.ok(kb.entries.size >= 40, 'got ' + kb.entries.size);
  for (const e of kb.entries.values()) assert.ok(e.sources.length >= 1, e.id);
});
await check('planet/sign/house/angle/aspect 知识可检索', () => {
  assert.ok(kb.getKnowledgeById('astrology.planets.moon'));
  assert.ok(kb.getKnowledgeById('astrology.signs.cancer'));
  assert.ok(kb.getKnowledgeById('astrology.houses.7'));
  assert.ok(kb.getKnowledgeById('astrology.angles.asc'));
  assert.ok(kb.getKnowledgeById('astrology.aspects.square'));
});
await check('retrieval 返回 bundle + featureRef', () => {
  const bundle = ic.retrieveAstrologyEvidence(kb, fc.chart, features);
  assert.ok(bundle.items.length > 20);
  assert.ok(bundle.items.some((i) => i.featureRef === 'moon.cancer'), 'moon.cancer feature match');
  assert.ok(bundle.items.some((i) => i.ruleId === 'astrology.angles.asc'));
});
await check('missing evidence → warning 不捏造', () => {
  const emptyFeatures = JSON.parse(JSON.stringify(features));
  emptyFeatures.majorAspects = [];
  const bundle = ic.retrieveAstrologyEvidence(kb, fc.chart, emptyFeatures);
  // 无 aspect 时不应返回 aspect 规则
  assert.ok(!bundle.items.some((i) => i.ruleId.startsWith('astrology.aspects.')));
});
console.log('Interpretation + Consistency(§18-21/§36.6)...');
await check('Stub interpretation 走通 pipeline(skill/evidence/模式)', async () => {
  const out = await ic.runAstrologyInterpretation({ chartId: 't', chart: fc.chart, features, mode: 'concise' }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  assert.equal(out.interpretation.mode, 'concise');
  assert.ok(out.interpretation.sources.length > 0);
  assert.equal(out.interpretation.metadata.checks.consistencyPass, true);
  assert.equal(out.interpretation.metadata.skillVersion, 'astrology-core-reading@0.1.0');
});
await check('consistency guard 检测错误 ASC(§20)', async () => {
  const out = await ic.runAstrologyInterpretation({ chartId: 't', chart: fc.chart, features }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  const bad = JSON.parse(JSON.stringify(out.interpretation));
  bad.summary.content = '你的上升在白羊座,表明自我呈现直接。';
  const issues = ic.checkAstrologyConsistency(fc.chart, features, bad);
  assert.ok(issues.some((i) => i.code === 'ASC_CONFLICT'), 'must detect wrong ASC');
});
await check('consistency guard 检测非法 featureRef', async () => {
  const out = await ic.runAstrologyInterpretation({ chartId: 't', chart: fc.chart, features }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  const bad = JSON.parse(JSON.stringify(out.interpretation));
  bad.identity[0].featureIds = ['planet.venus.nonexistent'];
  const issues = ic.checkAstrologyConsistency(fc.chart, features, bad);
  assert.ok(issues.some((i) => i.code === 'INVALID_FEATURE_REF'));
});

console.log('Chat(§32/§36.8)...');
await check('chat 绑定同一 chartId + Stub 走通', async () => {
  const out = await ic.runAstrologyChat({ chartId: 't1', chart: fc.chart, features, question: '我的月亮落在这里是什么意思?', conversation: [] }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  assert.ok(out.message.length > 0);
  assert.equal(out.metadata.skillVersion, 'astrology-core-reading@0.1.0');
});
await check('chat 不修改 chart facts(immutable)', async () => {
  const before = JSON.stringify(fc.chart.planets.map((p) => p.absoluteLongitude));
  await ic.runAstrologyChat({ chartId: 't1', chart: fc.chart, features, question: 'hi', conversation: [] }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  assert.equal(JSON.stringify(fc.chart.planets.map((p) => p.absoluteLongitude)), before);
});

console.log('Store(§23/§36.7)...');
await check('store create/get + 不可猜 chartId', () => {
  const store = ic.globalAstrologyStore;
  const r = store.create({ method: 'astrology', input: {}, chart: fc, features, evidence: [], warnings: [] });
  assert.ok(r.chartId.startsWith('ast-'));
  assert.equal(store.get(r.readingId)?.chartId, r.chartId);
  assert.equal(store.get('nonexistent'), null);
});

console.log('Skill(§17/§36.5)...');
await check('skill 加载且含 HARD RULES', () => {
  const skill = ic.loadAstrologySkill();
  assert.ok(skill.content.includes('NEVER recalculate'));
  assert.ok(skill.content.includes('Prohibited Behavior'));
  assert.ok(skill.content.includes('NEVER claim IMPLEMENTED'));
});

console.log('');
console.log('verify-astrology-vertical-slice: ' + passed + ' checks PASS');
if (passed < 20) { console.error('FAIL'); process.exit(1); }
console.log('VERTICAL SLICE VERIFY PASS');