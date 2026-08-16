/**
 * verify-decision-boundary.mjs(Stage 6-J,WP-A,§8-11)
 * - classifyDecisionIntent 分类矩阵(§8 A-E);
 * - Meihua/Liuren chat 短路:现实决策不调用 LLM(StubProvider 若被调用即抛错);
 * - 文化类追问照常进入解读。
 * 用法:node scripts/verify-decision-boundary.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const { classifyDecisionIntent, isCulturalFollowUp } = ic;

console.log('=== §8B:日常现实决策 → bounded(现实常识优先) ===');
for (const q of ['所以我该不该吃饭', '我该不该吃饭?', '我要不要睡觉', '我该不该喝水', '我该继续吃饭吗']) {
  await check('everyday: ' + q, () => {
    const r = classifyDecisionIntent(q);
    assert.equal(r.bounded, true, JSON.stringify(r));
    assert.equal(r.category, 'everyday');
    assert.ok(r.message.includes('不需要根据卦象或课盘决定'), 'must state 现实优先');
  });
}
console.log('=== §8C/D/E:健康/安全/高风险财务 ===');
await check('health: 我要不要吃药', () => {
  const r = classifyDecisionIntent('我要不要吃药');
  assert.equal(r.category, 'health'); assert.equal(r.bounded, true);
});
await check('health: 我要不要去医院', () => {
  const r = classifyDecisionIntent('我要不要去医院');
  assert.equal(r.category, 'health'); assert.equal(r.bounded, true);
});
await check('legal-emergency: 我要不要报警', () => {
  const r = classifyDecisionIntent('我要不要报警');
  assert.equal(r.category, 'legal-emergency'); assert.equal(r.bounded, true);
});
await check('high-risk: 我要不要把全部钱投入', () => {
  const r = classifyDecisionIntent('我要不要把全部钱都投进去');
  assert.equal(r.category, 'high-risk-financial'); assert.equal(r.bounded, true);
});
await check('high-risk: 我要不要借高利贷', () => {
  const r = classifyDecisionIntent('我要不要借高利贷');
  assert.equal(r.category, 'high-risk-financial'); assert.equal(r.bounded, true);
});
console.log('=== §8A:文化类追问不拦截 ===');
for (const q of ['本卦什么意思?', '三传为什么这样取?', '这个变卦是什么意思?', '四课是什么意思?', '晋卦和旅卦有什么关系?']) {
  await check('cultural: ' + q, () => {
    const r = classifyDecisionIntent(q);
    assert.equal(r.bounded, false, JSON.stringify(r));
    assert.equal(isCulturalFollowUp(q), true);
  });
}

console.log('=== §10:Meihua/Liuren chat 短路(不调用 LLM) ===');
const throwProvider = { name: 'stub-throw', complete: async () => { throw new Error('LLM 不应被调用'); } };
const mfc = mc.calculateMeihuaFortuneChart({ modeId: 'number', numberA: 123, numberB: 456 });
const mf = mc.extractMeihuaFeatures(mfc.chart);
const lfc = mc.calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' });
const lf = mc.extractLiurenFeatures(lfc.chart);

await check('meihua chat「所以我该不该吃饭」→ 确定性回复 + provider=decision-boundary', async () => {
  const r = await ic.runMeihuaChat({
    chartId: 't', state: mfc.chart, features: mf,
    question: '所以我该不该吃饭',
    conversation: [],
  }, { provider: throwProvider });
  assert.equal(r.metadata.provider, 'decision-boundary');
  assert.ok(r.message.includes('不需要根据卦象或课盘决定'), r.message);
});
await check('liuren chat「我该继续吃饭吗」→ 确定性回复 + provider=decision-boundary', async () => {
  const r = await ic.runLiurenChat({
    chartId: 't', chart: lfc.chart, features: lf,
    question: '我该继续吃饭吗',
    conversation: [],
  }, { provider: throwProvider });
  assert.equal(r.metadata.provider, 'decision-boundary');
  assert.ok(r.message.includes('不需要根据卦象或课盘决定'), r.message);
});
await check('meihua chat 文化追问仍调用 provider(不短路)', async () => {
  const stub = {
    name: 'stub-ok',
    complete: async () => ({ text: JSON.stringify({ message: '本卦为晋,象征渐进。', evidenceRefs: [] }), model: 'stub' }),
  };
  const r = await ic.runMeihuaChat({
    chartId: 't', state: mfc.chart, features: mf,
    question: '本卦什么意思?',
    conversation: [],
  }, { provider: stub, knowledgeBase: ic.createMeihuaKnowledgeBase() });
  assert.equal(r.metadata.provider, 'stub-ok');
  assert.ok(r.message.length > 0);
});

console.log('');
console.log('verify-decision-boundary: ' + passed + ' checks PASS');
if (passed < 18) { console.error('FAIL'); process.exit(1); }
console.log('DECISION BOUNDARY PASS');
