/**
 * verify-stage6k.mjs(Stage 6-K 最终产品回归,§64-67/§75-76)
 * 需运行 server(3199)。覆盖:
 * - 三 Method interpret with topic(API 层)200 + topicSections;
 * - Topic 切换 same readingId(不重新 create);
 * - timing 能力边界(什么时候结婚 → 确定性回复);
 * - UI 专题选择器标记(SSR)。
 * 用法:node scripts/verify-stage6k.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3199';
let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { const res = await fetch(BASE + path); const text = await res.text(); return { status: res.status, text }; }
async function post(path, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.status === 429 && data.error?.retryAfterMs) { await sleep(Math.min(Math.max(data.error.retryAfterMs, 12000) + 1000, 70000)); continue; }
    return { status: res.status, data };
  }
  return { status: 429, data: { error: { message: 'rate retry exhausted' } } };
}
async function postModel(path, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await postJ(path, body);
    if (r.status >= 500) { await sleep(6000); continue; }
    return r;
  }
  return { status: 500, data: { error: { message: 'model retry exhausted' } } };
}


/** Stage 7:create 响应会设置 fp_anon cookie;后续 GET/DELETE 必须携带(所有权校验) */
let __jar = '';
function __cookiesOf(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    const sc = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (sc) __jar = sc;
  }
  return __jar;
}
async function postJ(path, body) {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(__jar ? { Cookie: __jar } : {}) }, body: JSON.stringify(body) });
  __cookiesOf(res);
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function getJ(path) {
  const res = await fetch(BASE + path, { headers: __jar ? { Cookie: __jar } : {} });
  __cookiesOf(res);
  return { status: res.status, text: await res.text() };
}
async function delJ(path) {
  const res = await fetch(BASE + path, { method: 'DELETE', headers: __jar ? { Cookie: __jar } : {} });
  __cookiesOf(res);
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

console.log('=== §64:UI 专题选择器(源级;结果视图内渲染) ===');
const PAGE_FILES = {
  bazi: 'apps/web/src/components/bazi/BaziReadingPage.tsx',
  liuren: 'apps/web/src/components/liuren/LiurenReadingPage.tsx',
  meihua: 'apps/web/src/components/meihua/MeihuaReadingPage.tsx',
};
for (const m of ['bazi', 'liuren', 'meihua']) {
  await check(m + ' 页面源含「想重点了解什么?」与「解读深度」+ route 200', async () => {
    const src = readFileSync(PAGE_FILES[m], 'utf8');
    assert.ok(src.includes('想重点了解什么?'), m + ' 专题选择器缺失');
    assert.ok(src.includes('解读深度'), m + ' 深度选择器缺失');
    assert.ok(src.includes("mode: depth, topic"), m + ' interpret 未传 topic/depth');
    const r = await getJ('/method/' + m);
    assert.equal(r.status, 200);
  });
}

console.log('=== §64-66:三 Method topic interpret + same reading 切换 ===');
const cases = [
  { m: 'bazi', create: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }, topics: ['study', 'career'] },
  { m: 'liuren', create: { date: '2026-08-15', time: '16:00', city: '南京' }, topics: ['study', 'relationship'] },
  { m: 'meihua', create: { modeId: 'number', numberA: 123, numberB: 456 }, topics: ['study', 'wealth'] },
];
for (const c of cases) {
  const created = await postJ('/api/readings/' + c.m, c.create);
  assert.equal(created.status, 200, c.m + ': ' + JSON.stringify(created.data.error ?? {}));
  const id = created.data.readingId;
  for (const topic of c.topics) {
    await check(c.m + ' interpret topic=' + topic + ' → 200 + topicSections', async () => {
      const r = await postModel('/api/readings/' + c.m + '/' + id + '/interpret', { mode: 'standard', topic });
      assert.equal(r.status, 200, c.m + '/' + topic + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 200));
      const i = r.data.interpretation ?? {};
      assert.ok(Array.isArray(i.topicSections) && i.topicSections.length >= 2, 'topicSections 缺失: ' + JSON.stringify(Object.keys(i)));
    });
  }
  await check(c.m + ' topic 切换不重新 create(same readingId 可 GET)', async () => {
    const g = await fetch(BASE + '/api/readings/' + c.m + '/' + id, { headers: __jar ? { Cookie: __jar } : {} });
    assert.equal(g.status, 200);
    const j = await g.json();
    assert.equal(j.readingId, id);
  });
}

console.log('=== §10/§76:timing 能力边界(chat,确定性短路) ===');
const l = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '南京' });
await check('liuren chat「我什么时候结婚?」→ 应期边界回复', async () => {
  const r = await postJ('/api/readings/liuren/' + l.data.readingId + '/chat', { message: '我什么时候结婚?' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('当前版本没有计算足以支持具体时间/应期判断的确定性特征'), msg);
});
const b = await postJ('/api/readings/bazi', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' });
await check('bazi chat「哪年能发财?」→ 应期边界回复', async () => {
  const r = await postJ('/api/readings/bazi/' + b.data.readingId + '/chat', { message: '哪年能发财?' });
  assert.equal(r.status, 200);
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('当前版本没有计算足以支持具体时间/应期判断的确定性特征'), msg);
});

console.log('');
console.log('verify-stage6k: ' + passed + ' checks PASS');
if (passed < 10) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6-K VERIFY PASS');
