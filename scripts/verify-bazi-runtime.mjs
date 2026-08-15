/**
 * verify-bazi-runtime.mjs — Stage 5-C Runtime Hotfix 集成回归
 *
 * 背景:真实浏览器 QA 发现关系域运行时未贯通 —— core session 问关系问题全部退回
 *       generic Bazi chat(只回大运/说地支不构成性格/地点无模板/总结五行 dump)。
 * 修复:意图感知 chat 分发 + ensureRelationshipOnSession(core session 现算 features)
 *       + relationship 知识 preferTopics + planner 按 intent 限制 section。
 *
 * 覆盖(确定性,Stub 捕获 prompt 断言):
 *   1. core session(无 relationship)问关系问题 → 自动升级(features 挂同一 canonical session);
 *   2. timingWindows(2029/2030/2032/2033/2035)进入 chat prompt;
 *   3. branchRelations(寅申冲/刑)进入 chat prompt;
 *   4. relationship 知识条目进入 allowedKnowledgeRefs;
 *   5. planner 指令进入 prompt(timing-only → 禁 generic dump);
 *   6. 地点问题 → RELATIONSHIP_LOCATION 模板短路(不调 LLM);
 *   7. 对象具体特征 → 模板短路;
 *   8. 无 timingWindows fixture → prompt 明示缺少 Evidence(不拿大运替代);
 *   9. 无 branchRelations fixture → prompt 明示无结构关系(不说平台不支持);
 *   10. TTL/会话不变量(沿用 verify-bazi-session)。
 * 用法:node scripts/verify-bazi-runtime.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const kc = require('../packages/knowledge-core/dist/index.js');
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log('  ✓ ' + name);
}

const kb = new kc.KnowledgeBase();
const INPUT = { birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' };

/** 捕获 prompt 的 Stub(确定性,不调真实 LLM) */
function captureStub(capture) {
  return new ic.StubProvider({
    respond: (messages) => {
      capture.prompt = messages.find((m) => m.role === 'system')?.content ?? '';
      return JSON.stringify({ message: '从该传统体系的解释框架看……(Stub 演示,非真实 AI)。', knowledgeRefs: [], followUpSuggestions: [] });
    },
  });
}

console.log('验证 core session 自动升级(§C/§D)...');
const out = await ic.runInterpretationPipeline({ mode: 'simple', input: INPUT }, { knowledgeBase: kb, provider: new ic.StubProvider() });
const store = new ic.SessionStore();
const session = store.create({ chart: out.chart, knowledgeContext: out.context, initialInterpretation: out.interpretation });
await check('core session 初始无 relationship(复现 QA 场景)', () => {
  assert.equal(session.domains['bazi.relationship'], undefined);
});
await check('ensureRelationshipOnSession 挂载到同一 canonical session(不建第二套)', () => {
  const id = session.id;
  ic.ensureRelationshipOnSession(session, { knowledgeBase: kb });
  assert.ok(session.domains['bazi.relationship']);
  assert.equal(session.id, id);
  assert.ok(session.chart.chart.fourPillars.day.branch === '辰', 'immutable chart 未被修改');
});
await check('features 含 timingWindows(2029/2030/2032/2033/2035 high)', () => {
  const wins = session.domains['bazi.relationship'].features.timingWindows.filter((w) => w.attentionLevel === 'high');
  const years = wins.map((w) => w.year);
  for (const y of [2029, 2030, 2032, 2033, 2035]) assert.ok(years.includes(y), 'missing ' + y);
});
await check('features 含 branchRelations(寅申冲/刑)', () => {
  const rels = session.domains['bazi.relationship'].features.branchRelations;
  assert.ok(rels.length >= 2, 'got ' + rels.length);
  const text = JSON.stringify(rels);
  assert.ok(text.includes('寅') && text.includes('申'), 'branch relations must involve 寅申');
});
await check('relationship 知识条目进入 allowedKnowledgeRefs(§A)', () => {
  const ids = session.knowledgeContext.entries.map((e) => e.id);
  assert.ok(ids.includes('bazi.relationship.palace'));
  assert.ok(ids.includes('bazi.relationship.ten-gods'));
  assert.ok(ids.includes('bazi.relationship.gender-note'));
});

console.log('验证 chat prompt 注入(§E/§F/§H/§J)...');
const cap = { prompt: '' };
const stub = captureStub(cap);
await check('时机问题 → RELATIONSHIP_TIMING,窗口进入 prompt', async () => {
  const res = await ic.runRelationshipChatTurn(session, '哪一年更值得关注?', { provider: stub, knowledgeBase: kb });
  assert.equal(res.baziIntent, 'RELATIONSHIP_TIMING');
  assert.ok(cap.prompt.includes('2029') && cap.prompt.includes('2032'), 'timing windows in prompt');
  assert.ok(cap.prompt.includes('流年观察窗口'));
});
await check('prompt 含 PLANNER 与"禁止 generic personality"', () => {
  assert.ok(cap.prompt.includes('PLANNER'));
  assert.ok(cap.prompt.includes('禁止输出五行/十神/性格'));
});
await check('地支关系问题 → prompt 含实际关系 + 禁止"不支持"', async () => {
  const res = await ic.runRelationshipChatTurn(session, '我的地支有哪些关系?', { provider: stub, knowledgeBase: kb });
  assert.ok(cap.prompt.includes('四柱结构关系'), 'relations block in prompt');
  assert.ok(cap.prompt.includes('禁止声称') && cap.prompt.includes('不支持合冲刑害'), 'no-unsupported rule in prompt');
});
await check('关系知识块进入 prompt(allowedKnowledgeRefs 含 relationship.*)', () => {
  assert.ok(cap.prompt.includes('bazi.relationship.palace'));
});
await check('地点问题 → 模板短路,不调用 LLM(§G)', async () => {
  cap.prompt = '';
  const res = await ic.runRelationshipChatTurn(session, '我会在哪个城市遇到对象?', { provider: stub, knowledgeBase: kb });
  assert.equal(res.baziIntent, 'RELATIONSHIP_LOCATION');
  assert.ok(res.response.message.includes('不支持预测'));
  assert.equal(res.response.metadata.provider, 'deterministic');
  assert.equal(cap.prompt, '', '不得调用 LLM');
});
await check('对象具体特征 → 模板短路,不调用 LLM', async () => {
  cap.prompt = '';
  const res = await ic.runRelationshipChatTurn(session, '对象是什么职业?', { provider: stub, knowledgeBase: kb });
  assert.equal(res.baziIntent, 'RELATIONSHIP_PARTNER');
  assert.ok(res.response.message.includes('不支持从命盘预测'));
  assert.equal(cap.prompt, '', '不得调用 LLM');
});

console.log('验证无数据时的诚实回答(§I/§J)...');
await check('timingWindows=[] fixture → prompt 明示缺少 Evidence(不拿大运替代)', async () => {
  const emptyFeatures = {
    ...session.domains['bazi.relationship'].features,
    timingWindows: [],
    branchRelations: [],
    dayBranchRelations: [],
  };
  const sess2 = store.create({ chart: out.chart, knowledgeContext: out.context, domains: { 'bazi.relationship': { features: emptyFeatures, createdAt: new Date().toISOString(), version: 't' } } });
  const cap2 = { prompt: '' };
  const stub2 = captureStub(cap2);
  const res = await ic.runRelationshipChatTurn(sess2, '哪几年值得关注?', { provider: stub2, knowledgeBase: kb });
  assert.ok(cap2.prompt.includes('timingWindows 为空') || cap2.prompt.includes('缺少 Calculator Evidence'), 'prompt must state missing evidence');
  assert.ok(!cap2.prompt.includes('代替'), 'no dayun substitute mention');
});
await check('branchRelations=[] fixture → prompt 明示无结构关系(不说平台不支持)', async () => {
  const emptyFeatures = {
    ...session.domains['bazi.relationship'].features,
    branchRelations: [],
    dayBranchRelations: [],
  };
  const sess3 = store.create({ chart: out.chart, knowledgeContext: out.context, domains: { 'bazi.relationship': { features: emptyFeatures, createdAt: new Date().toISOString(), version: 't' } } });
  const cap3 = { prompt: '' };
  const stub3 = captureStub(cap3);
  const res = await ic.runRelationshipChatTurn(sess3, '我的地支有哪些关系?', { provider: stub3, knowledgeBase: kb });
  assert.ok(cap3.prompt.includes('未计算到结构关系') || cap3.prompt.includes('未发现已支持的结构关系'));
});

console.log('');
console.log('verify-bazi-runtime: ' + passed + ' checks PASS');
if (passed < 13) {
  console.error('FAIL: 断言数量异常');
  process.exit(1);
}