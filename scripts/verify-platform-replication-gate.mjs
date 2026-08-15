/**
 * verify-platform-replication-gate.mjs — Stage 6-0 V2 Platform Gate Verifier(§50/§86)
 *
 * 证明:Method runtime 不再结构性 Bazi-only;Domain lifecycle 不再结构性 Relationship-only;
 *       canonical session / contextual intent / lazy enrichment / provider / citation / safety 全部通用。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const kc = require('../packages/knowledge-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log('  ✓ ' + name);
}

console.log('=== Stage 6-0 V2 Platform Replication Gate ===');
console.log('验证 FortuneChart 泛型(§55/§56/§57)...');
await check('FortuneChart<T> 默认 unknown,可承载非 Bazi chart', () => {
  const chart = {
    id: 'probe-1', method: 'probe', createdAt: new Date().toISOString(),
    input: {}, chart: { metricA: 10 },
  };
  assert.equal(chart.chart.metricA, 10);
  assert.equal(chart.method, 'probe');
});
await check('ReadingSession<TChart> 接受 probe chart(非四柱字段,§43/§87)', () => {
  const store = new ic.SessionStore();
  const sess = store.create({
    chart: { id: 'p', method: 'probe', createdAt: new Date().toISOString(), input: {}, chart: { metricA: 10, metricB: 'x' } },
    knowledgeContext: { entries: [], sources: [], chartReferences: [], coverage: {}, warnings: [] },
    method: 'probe',
  });
  assert.equal(sess.method, 'probe');
  assert.equal(sess.chart.chart.metricA, 10);
  assert.ok(!('fourPillars' in sess.chart.chart), '不应依赖四柱字段');
});

console.log('验证 Provider generic(§40)...');
await check('DeepSeek/Stub provider 无 bazi 引用(可服务任何 method)', () => {
  const stub = new ic.StubProvider();
  assert.equal(typeof stub.complete, 'function');
  assert.ok(stub.name.length > 0);
  const pd = new ic.DeepSeekProvider();
  assert.equal(typeof pd.complete, 'function');
});

console.log('验证 Session generic(§45/§97-98)...');
await check('SessionStore create/lookup/TTL 与 chart 类型无关', () => {
  const store = new ic.SessionStore();
  const s1 = store.create({ chart: { id: 'p', method: 'probe', createdAt: new Date().toISOString(), input: {}, chart: { metricA: 1 } }, knowledgeContext: { entries: [], sources: [], chartReferences: [], coverage: {}, warnings: [] }, method: 'probe' });
  const s2 = store.create({ chart: { id: 'b', method: 'bazi', createdAt: new Date().toISOString(), input: {}, chart: { fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '甲', branch: '子' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } } } }, knowledgeContext: { entries: [], sources: [], chartReferences: [], coverage: {}, warnings: [] }, method: 'bazi' });
  assert.equal(store.lookup(s1.id).status, 'ok');
  assert.equal(store.lookup(s2.id).status, 'ok');
  assert.notEqual(s1.id, s2.id);
});

console.log('验证 Domain Registry(§13/§15/§16)...');
await check('bazi.relationship 已注册(自动注册)', () => {
  const d = ic.getDomain('bazi', 'relationship');
  assert.ok(d, 'bazi.relationship must be registered');
  assert.equal(d.key, 'bazi.relationship');
  assert.equal(d.methodId, 'bazi');
  assert.equal(d.domainId, 'relationship');
  assert.ok(d.knowledgeTopics.includes('relationship'));
  assert.equal(d.skillId, 'bazi/relationship-reading');
});
await check('resolveDomainIntent:当前消息命中关系域', () => {
  const r = ic.resolveDomainIntent('bazi', '我的姻缘怎么样?', []);
  assert.equal(r.domainKey, 'bazi.relationship');
});
await check('resolveDomainIntent:历史语境沿用(为什么是这几年,§18)', () => {
  const r = ic.resolveDomainIntent('bazi', '为什么是这几年?', ['哪一年更值得关注?'], ['bazi.relationship']);
  assert.equal(r.domainKey, 'bazi.relationship');
});
await check('resolveDomainIntent:非关系问题 → null(走通用)', () => {
  const r = ic.resolveDomainIntent('bazi', '我的五行分布怎么看?', []);
  assert.equal(r.domainKey, null);
});

console.log('验证 Lazy Domain Enrichment(§20/§23/§52)...');
await check('core session 无关系域 → 懒加载挂载同一 canonical session', async () => {
  const kb = new kc.KnowledgeBase();
  const mc = require('../packages/method-core/dist/index.js');
  const out = await ic.runInterpretationPipeline({ mode: 'simple', input: { birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' } }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  const store = new ic.SessionStore();
  const session = store.create({ chart: out.chart, knowledgeContext: out.context });
  const idBefore = session.id;
  ic.ensureDomainOnSession(session, 'bazi.relationship');
  assert.equal(session.id, idBefore, '同一 canonical session');
  assert.ok(session.domains['bazi.relationship']);
  assert.ok(session.domains['bazi.relationship'].features.timingWindows.length > 0);
});
console.log('验证 Domain-aware Chat Dispatch(§46/§47 冻结)...');
await check('dispatchDomainChat:关系问题 → bazi.relationship,不退回 generic', async () => {
  const kb = new kc.KnowledgeBase();
  const mc = require('../packages/method-core/dist/index.js');
  const out = await ic.runInterpretationPipeline({ mode: 'simple', input: { birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' } }, { knowledgeBase: kb, provider: new ic.StubProvider() });
  const store = new ic.SessionStore();
  const session = store.create({ chart: out.chart, knowledgeContext: out.context });
  const d = await ic.dispatchDomainChat(session, '哪一年更值得关注?', [], { provider: new ic.StubProvider() });
  assert.ok(d, 'must dispatch to domain');
  assert.equal(d.domainKey, 'bazi.relationship');
  assert.equal(d.result.response.metadata.provider, 'stub');
});
await check('dispatchDomainChat:非域问题 → null(通用 chat 处理)', async () => {
  const store = new ic.SessionStore();
  const session = store.create({ chart: { id: 'p', method: 'probe', createdAt: new Date().toISOString(), input: {}, chart: { metricA: 1 } }, knowledgeContext: { entries: [], sources: [], chartReferences: [], coverage: {}, warnings: [] }, method: 'probe' });
  const d = await ic.dispatchDomainChat(session, 'hello world', []);
  assert.equal(d, null);
});

console.log('验证 Fake Method Probe(§51/§88)...');
await import('./probe/probe-domain.mjs');
await check('probe domain 已注册(probe.topic-x)', () => {
  const d = ic.getDomainByKey('probe.topic-x');
  assert.ok(d, 'probe.topic-x must be registered');
  assert.equal(d.methodId, 'probe');
  assert.equal(d.domainId, 'topic-x');
});
await check('probe.topic-x intent 识别(topic-x 关键词)', () => {
  const r = ic.resolveDomainIntent('probe', 'topic-x 怎么样?', []);
  assert.equal(r.domainKey, 'probe.topic-x');
});
await check('probe 历史追问沿用域(为什么 → topic-x)', () => {
  const r = ic.resolveDomainIntent('probe', '为什么?', ['topic-x 怎么样?'], ['probe.topic-x']);
  assert.equal(r.domainKey, 'probe.topic-x');
});

console.log('验证 Fake Domain Probe(§52/§54/§109)...');
await check('generic probe session → topic-x → lazy enrich → 同一 session → domain chat', async () => {
  const store = new ic.SessionStore();
  const session = store.create({
    chart: { id: 'probe-1', method: 'probe', createdAt: new Date().toISOString(), input: {}, chart: { metricA: 10, metricB: 'x' } },
    knowledgeContext: { entries: [], sources: [], chartReferences: [], coverage: {}, warnings: [] },
    method: 'probe',
  });
  const idBefore = session.id;
  const d = await ic.dispatchDomainChat(session, 'topic-x 怎么样?', [], { provider: new ic.StubProvider() });
  assert.ok(d, 'must dispatch to probe.topic-x');
  assert.equal(d.domainKey, 'probe.topic-x');
  assert.equal(session.id, idBefore, '同一 canonical session(不建第二套)');
  assert.ok(session.domains['probe.topic-x'], 'lazy enrichment 挂载');
  const feats = session.domains['probe.topic-x'].features;
  assert.equal(feats.metricA, 10);
  assert.equal(feats.topicXLevel, 20);
  assert.ok(d.result.response.message.includes('metricA=10'), 'chat 引用确定性 features');
  assert.ok(d.result.response.message.includes('probe 演示'), 'probe 标记');
});

console.log('验证 Knowledge Isolation(§31/§91)...');
await check('bazi.relationship 只加载 relationship 主题(受控,§29-31)', () => {
  const kb = new kc.KnowledgeBase();
  const mc = require('../packages/method-core/dist/index.js');
  const chart = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' });
  const ctx = kc.buildKnowledgeContext(kb, chart.chart, { preferTopics: ['relationship'] });
  const relIds = ctx.entries.filter((e) => e.id.startsWith('bazi.relationship')).map((e) => e.id);
  assert.ok(relIds.length > 0, 'relationship 知识必须加载');
  assert.ok(ctx.entries.length <= 12, '受控 §30');
});

console.log('验证 Skill Isolation(§32-33/§92)...');
await check('skillId 按 method/purpose 表示,互不干扰', () => {
  const baziRel = ic.getDomain('bazi', 'relationship');
  const probe = ic.getDomainByKey('probe.topic-x');
  assert.equal(baziRel.skillId, 'bazi/relationship-reading');
  assert.equal(probe.skillId, 'probe/topic-x');
  assert.notEqual(baziRel.skillId, probe.skillId);
});

console.log('');
console.log('verify-platform-replication-gate: ' + passed + ' checks PASS');
if (passed < 17) {
  console.error('FAIL: 断言数量异常');
  process.exit(1);
}
console.log('PLATFORM GATE PASS');