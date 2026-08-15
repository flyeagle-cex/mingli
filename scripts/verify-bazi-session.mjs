/**
 * verify-bazi-session.mjs — Stage 5-C Hotfix 回归:ReadingSession 生命周期与共享 Store
 *
 * 背景:Next.js 对每个 API route 独立打包,interpret/chat 各自内联一份 interpretation-core,
 *       模块顶层 new SessionStore() 导致两份 Map → chat 永远读不到 interpret 建的 session,
 *       被误报为 session_expired。修复:globalThis singleton(§3/§4/§7/§8)。
 *
 * 覆盖:
 *   1. create → 立即 lookup → ok(非 expired);
 *   2. 双模块副本(模拟双 route chunk)共享同一 store(interpret 建,chat 读);
 *   3. chat 轮次后同一 sessionId 可继续(多轮);
 *   4. relationship interpretation 挂在同一 session(不建第二套);
 *   5. TTL 未到期不得 expired(注入时钟);
 *   6. TTL 到期 fixture → lookup = expired;
 *   7. 未知 id → not_found(不再伪装 expired);
 *   8. SESSION_ID_MISSING 语义(chat 路由层由 API 测试覆盖,此处验证 store 层)。
 * 用法:node scripts/verify-bazi-session.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log('  ✓ ' + name);
}

const kb = new (require('../packages/knowledge-core/dist/index.js').KnowledgeBase)();
const stub = new ic.StubProvider();
const INPUT = { birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' };

console.log('验证 shared singleton(§3/§4)...');
await check('globalSessionStore 是 globalThis 单例', () => {
  const key = '__FATE_GLOBAL_SESSION_STORE__';
  assert.equal(ic.globalSessionStore, globalThis[key]);
});
await check('再次加载(模拟 HMR/多 chunk)仍为同一实例', () => {
  const distPath = resolve('packages/interpretation-core/dist/index.js');
  const ic2 = require(distPath);
  assert.equal(ic.globalSessionStore, ic2.globalSessionStore);
});

console.log('验证 create → 立即 lookup(§8 核心回归)...');
const store = new ic.SessionStore();
let session;
await check('create 返回带 UUID 的 session', () => {
  session = store.create({ chart: { fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '甲', branch: '子' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } }, fiveElements: { distribution: {} }, tenGods: [] }, knowledgeContext: { entries: [], version: 't' } });
  assert.match(session.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
});
await check('立即 lookup → ok(非 expired;TTL 60min 未到期)', () => {
  const r = store.lookup(session.id);
  assert.equal(r.status, 'ok');
  assert.equal(r.session.id, session.id);
});
await check('get() 兼容接口返回同一 session', () => {
  assert.equal(store.get(session.id), session);
});

console.log('验证 chat 轮次后同一 sessionId 可继续(§8)...');
const out = await ic.runInterpretationPipeline({ mode: 'simple', input: INPUT }, { knowledgeBase: kb, provider: stub });
const chatSession = store.create({ chart: out.chart, knowledgeContext: out.context, initialInterpretation: out.interpretation });
await check('第一轮 chat 成功(基于同一 session)', () => {
  const t = ic.runChatTurn(chatSession, '什么是正官?', { provider: stub });
  return t.then(() => {});
});
await check('第二轮仍可 lookup(多轮不丢 session)', () => {
  const r = store.lookup(chatSession.id);
  assert.equal(r.status, 'ok');
  assert.equal(r.session, chatSession);
});

console.log('验证 relationship 挂同一 session(§6)...');
const relOut = await ic.runRelationshipAnalysis({ input: INPUT, question: '我的姻缘怎么样?' }, { knowledgeBase: kb, provider: stub });
const relSession = store.create({
  chart: relOut.chart,
  knowledgeContext: relOut.context,
  domains: {
    'bazi.relationship': { features: relOut.features, interpretation: relOut.interpretation, createdAt: new Date().toISOString(), version: 'bazi.relationship@0.1.0' },
  },
});
await check('relationship session 只有一个 canonical id,不建第二套', () => {
  assert.ok(relSession.domains['bazi.relationship']);
  const r = store.lookup(relSession.id);
  assert.equal(r.status, 'ok');
  assert.ok(r.session.domains['bazi.relationship'], 'relationship 数据挂在同一 session 的 domains 上');
});
await check('relationship 追问可继续(模板短路/LLM)', () => {
  const t = ic.runRelationshipChatTurn(relSession, '我会在哪个城市遇到对象?', { provider: stub });
  return t.then((res) => assert.equal(res.baziIntent, 'RELATIONSHIP_LOCATION'));
});
await check('relationship 追问后同一 session 仍可读', () => {
  const r = store.lookup(relSession.id);
  assert.equal(r.status, 'ok');
});

console.log('验证 TTL 语义(§7/§8)...');
await check('TTL 未到期(59min)不返回 expired', () => {
  let now = 1_000_000;
  const s2 = new ic.SessionStore({ now: () => now });
  const sess = s2.create({ chart: { fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '甲', branch: '子' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } }, fiveElements: { distribution: {} }, tenGods: [] }, knowledgeContext: { entries: [], version: 't' } });
  now += 59 * 60 * 1000;
  assert.equal(s2.lookup(sess.id).status, 'ok');
});
await check('TTL 到期(61min)→ expired', () => {
  let now = 1_000_000;
  const s3 = new ic.SessionStore({ now: () => now });
  const sess = s3.create({ chart: { fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '甲', branch: '子' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } }, fiveElements: { distribution: {} }, tenGods: [] }, knowledgeContext: { entries: [], version: 't' } });
  now += 61 * 60 * 1000;
  assert.equal(s3.lookup(sess.id).status, 'expired');
  // expired 后 get 为 null(已删除)
  assert.equal(s3.get(sess.id), null);
});
await check('未知 id → not_found(不再伪装 expired,§7)', () => {
  const r = store.lookup('00000000-0000-0000-0000-000000000000');
  assert.equal(r.status, 'not_found');
});

console.log('验证双 chunk 共享(§3;模拟 Next.js 双 route 内联)...');
await check('同路径重载共享同一 store(模拟 HMR)', () => {
  const distPath = resolve('packages/interpretation-core/dist/index.js');
  const icA = require(distPath);
  const icB = require(distPath);
  const sess = icA.globalSessionStore.create({ chart: { fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '甲', branch: '子' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } }, fiveElements: { distribution: {} }, tenGods: [] }, knowledgeContext: { entries: [], version: 't' } });
  const r2 = icB.globalSessionStore.lookup(sess.id);
  assert.equal(r2.status, 'ok');
  assert.equal(icA.globalSessionStore, icB.globalSessionStore);
});
await check('物理双份 dist 拷贝(真实 webpack 双 chunk)共享同一 store', () => {
  // 模拟 Next.js 把 interpretation-core 分别内联进 interpret 与 chat 两个 route chunk:
  // 两份完全独立的 dist 目录,各自 new 出 SessionStore 类 → 但 globalThis 单例保证共享。
  // 临时目录放 monorepo 内,使裸包解析(@fate-platform/*)能向上找到 node_modules
  const srcDir = resolve('packages/interpretation-core/dist');
  const dA = mkdtempSync(resolve('.tmp-chunk-a-'));
  const dB = mkdtempSync(resolve('.tmp-chunk-b-'));
  try {
    cpSync(srcDir, dA, { recursive: true });
    cpSync(srcDir, dB, { recursive: true });
    const icA = require(join(dA, 'index.js'));
    const icB = require(join(dB, 'index.js'));
    assert.notEqual(icA, icB, '物理拷贝应为不同模块实例');
    assert.equal(icA.globalSessionStore, icB.globalSessionStore, '必须共享同一 store');
    // interpret(chunk A)创建
    const sess = icA.globalSessionStore.create({ chart: { fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '甲', branch: '子' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } }, fiveElements: { distribution: {} }, tenGods: [] }, knowledgeContext: { entries: [], version: 't' } });
    // chat(chunk B)立即读取 → 必须是 ok,绝不能 expired
    const got = icB.globalSessionStore.lookup(sess.id);
    assert.equal(got.status, 'ok', '双 chunk 下立即读取必须成功');
    assert.equal(got.session.id, sess.id);
  } finally {
    rmSync(dA, { recursive: true, force: true });
    rmSync(dB, { recursive: true, force: true });
  }
});

console.log('');
console.log('verify-bazi-session: ' + passed + ' checks PASS');
if (passed < 12) {
  console.error('FAIL: 断言数量异常');
  process.exit(1);
}