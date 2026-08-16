/**
 * verify-stage6k-meihua-topics.mjs(Stage 6-K,WP-E,§37-41/§72-73)
 * - Meihua Truth 不变(§37);
 * - Topic Contracts + Topic Knowledge;
 * - Topic Separation(同一卦:study ≠ relationship,Truth 相同);
 * - Stub prompt 含 topic + fact contract。
 * 用法:node scripts/verify-stage6k-meihua-topics.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const mfc = mc.calculateMeihuaFortuneChart({ modeId: 'number', numberA: 123, numberB: 456 });
const mf = mc.extractMeihuaFeatures(mfc.chart);

console.log('=== §37:Meihua Truth 不变 ===');
await check('本卦/动爻/变卦/互卦/体用 deterministic(6-G 口径)', () => {
  const s = mfc.chart;
  assert.ok(s.originalHexagram.canonicalName.length === 1);
  assert.ok(s.movingLine >= 1 && s.movingLine <= 6);
  assert.ok(s.changedHexagram.canonicalName.length === 1);
  assert.ok(s.mutualHexagram.canonicalName.length === 1);
  assert.ok(['wood', 'fire', 'earth', 'metal', 'water'].includes(s.bodyTrigram.element));
  assert.ok(['wood', 'fire', 'earth', 'metal', 'water'].includes(s.useTrigram.element));
});
await check('same input → same divination(deterministic)', () => {
  const b = mc.calculateMeihuaFortuneChart({ modeId: 'number', numberA: 123, numberB: 456 });
  assert.equal(b.chart.originalHexagram.canonicalName, mfc.chart.originalHexagram.canonicalName);
  assert.equal(b.chart.movingLine, mfc.chart.movingLine);
});

console.log('=== §39-41/§81:Topic Contracts + Knowledge ===');
for (const t of ['general', 'study', 'career', 'wealth', 'relationship']) {
  await check('meihua topic contract + knowledge: ' + t, () => {
    const c = ic.meihuaTopicContract(t);
    assert.ok(c.sections.length >= 6, t + ' sections');
    assert.ok(existsSync('knowledge/meihua/entries/topics/' + t + '.md'), 'knowledge missing ' + t);
  });
}
await check('career/wealth 契约聚焦不同(§41:不是替换标题)', () => {
  const c = ic.meihuaTopicContract('career');
  const w = ic.meihuaTopicContract('wealth');
  assert.ok(c.focus !== w.focus);
  assert.ok(c.sections[0] !== w.sections[0]);
});

console.log('=== §72-73:Topic Separation(stub;Truth 相同,解释不同) ===');
let lastPrompt = '';
const stub = {
  name: 'stub-cap',
  complete: async (msgs) => {
    lastPrompt = msgs.map((m) => m.content).join('\n');
    return { text: JSON.stringify({
      method: 'meihua', mode: 'standard',
      summary: { key: 's', title: '摘要', content: '本卦为' + mfc.chart.originalHexagram.canonicalName + '。', featureIds: ['meihua.original_hexagram'], ruleIds: ['meihua.concept.ben-gua'], chartRefs: [] },
      hexagramSection: { key: 'h', title: '本卦', content: '本卦为' + mfc.chart.originalHexagram.canonicalName + '。', featureIds: ['meihua.original_hexagram'], ruleIds: [], chartRefs: [] },
      changeSection: { key: 'c', title: '变卦', content: '第' + mfc.chart.movingLine + '爻动。', featureIds: ['meihua.moving_line'], ruleIds: [], chartRefs: [] },
      topicSections: [{ key: 't1', title: '专题', content: '专题内容。', featureIds: ['meihua.original_hexagram'], ruleIds: [], chartRefs: [] }],
      limitations: [], warnings: [],
    }), model: 'stub' };
  },
};
await check('topic=study prompt 含 TOPIC(学业) + fact_contract', async () => {
  const r = await ic.runMeihuaInterpretation({ chartId: 't', state: mfc.chart, features: mf, mode: 'standard', topic: 'study' }, { provider: stub, knowledgeBase: ic.createMeihuaKnowledgeBase() });
  assert.ok(r.interpretation.topicSections?.length > 0);
  assert.ok(lastPrompt.includes('TOPIC(学业'), lastPrompt.slice(0, 160));
  assert.ok(lastPrompt.includes('<fact_contract>'));
});
await check('topic=relationship prompt 含 TOPIC(感情)(不同 topic)', async () => {
  await ic.runMeihuaInterpretation({ chartId: 't', state: mfc.chart, features: mf, mode: 'standard', topic: 'relationship' }, { provider: stub, knowledgeBase: ic.createMeihuaKnowledgeBase() });
  assert.ok(lastPrompt.includes('TOPIC(感情'), 'relationship topic missing');
  assert.ok(!lastPrompt.includes('TOPIC(学业'), 'topic 未切换');
});
await check('topic=wealth 知识与 study 不同(ruleId 注入)', async () => {
  await ic.runMeihuaInterpretation({ chartId: 't', state: mfc.chart, features: mf, mode: 'concise', topic: 'wealth' }, { provider: stub, knowledgeBase: ic.createMeihuaKnowledgeBase() });
  assert.ok(lastPrompt.includes('meihua.topic.wealth'), 'wealth knowledge 未注入');
});

console.log('');
console.log('verify-stage6k-meihua-topics: ' + passed + ' checks PASS');
if (passed < 10) { console.error('FAIL'); process.exit(1); }
console.log('MEIHUA 6K TOPICS PASS');
