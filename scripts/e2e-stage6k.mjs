/**
 * e2e-stage6k.mjs(Stage 6-K,§74-76 真实 DeepSeek 验收)
 * 需运行 server(3199)。Bazi/Liuren/Meihua 各 3 topics × standard + 1 × deep(共 12 次真实 interpret)
 * + follow-up(§75)+ timing 边界(§76)。
 * 用法:node scripts/e2e-stage6k.mjs
 */
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:3199';
let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function post(path, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(__jar ? { Cookie: __jar } : {}) }, body: JSON.stringify(body) });
    __cookiesOf(res);
    const data = await res.json();
    if (res.status === 429 && data.error?.retryAfterMs) { await sleep(Math.min(Math.max(data.error.retryAfterMs, 12000) + 1000, 70000)); continue; }
    return { status: res.status, data };
  }
  return { status: 429, data: { error: { message: 'rate retry exhausted' } } };
}
async function postModel(path, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await post(path, body);
    if (r.status >= 500) { await sleep(6000); continue; }
    return r;
  }
  return { status: 500, data: { error: { message: 'model retry exhausted' } } };
}
const interpText = (d) => {
  const i = d.interpretation ?? {};
  const secs = [i.summary, i.dayMasterSection, i.elementsSection, i.tenGodsSection, i.structureSection, i.hexagramSection, i.changeSection, i.bodyUseSection, i.transmissionsSection, ...(i.pillars ?? []), ...(i.structure ?? []), ...(i.topicSections ?? [])];
  return secs.map((s) => (typeof s === 'object' && s?.content ? s.content : '')).join('\n');
};

/** 与守卫一致的 negation-aware 未支持事实扫描(§77):返回命中的非否定术语,否则 null */
const UNSUPPORTED_BY_METHOD = {
  // 印星/劫财/十神 是 bazi 合法十神类别;liuren 禁止(六亲口径),meihua 禁止
  bazi: ['格局', '喜用神', '用神', '忌神', '身强', '身弱', '神煞', '应期', '驿马', '流年'],
  liuren: ['神煞', '流年', '应期', '劫财', '印星', '驿马', '比肩', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印', '十神'],
  meihua: ['应期', '外应', '神煞', '流年', '驿马'],
};
function unsupportedTerm(t, method) {
  const terms = UNSUPPORTED_BY_METHOD[method] ?? [];
  for (const term of terms) {
    let idx = t.indexOf(term);
    while (idx !== -1) {
      if (idx > 0 && (t[idx - 1] === '自' || t[idx - 1] === '本')) { idx = t.indexOf(term, idx + 1); continue; }
      const before = t.slice(Math.max(0, idx - 10), idx);
      const negated = /(不|无|非|没有|尚未|暂不)/.test(before) || /未(纳入|涉及|包含|计算|涵盖)/.test(t.slice(Math.max(0, idx - 10), idx + 6));
      if (!negated) return term;
      idx = t.indexOf(term, idx + 1);
    }
  }
  return null;
}

const configs = [
  { m: 'bazi', create: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }, topics: ['study', 'career', 'wealth'], deepTopic: 'relationship', allowedProbe: '十神' },
  { m: 'liuren', create: { date: '2026-08-15', time: '16:00', city: '南京' }, topics: ['study', 'career', 'wealth'], deepTopic: 'relationship', allowedProbe: '六亲' },
  { m: 'meihua', create: { modeId: 'number', numberA: 123, numberB: 456 }, topics: ['study', 'career', 'wealth'], deepTopic: 'relationship', allowedProbe: '卦象' },
];

for (const c of configs) {
  const created = await post('/api/readings/' + c.m, c.create);
  assert.equal(created.status, 200, c.m + ': ' + JSON.stringify(created.data.error ?? {}));
  const id = created.data.readingId;
  
/** Stage 7:create 响应设置 fp_anon cookie;后续请求携带(所有权校验) */
let __jar = '';
function __cookiesOf(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    const sc = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (sc) __jar = sc;
  }
  return __jar;
}

console.log('=== ' + c.m + '(readingId=' + id + ') ===');
  for (const topic of c.topics) {
    await check(c.m + ' ' + topic + ' standard interpret(真实模型)', async () => {
      const r = await postModel('/api/readings/' + c.m + '/' + id + '/interpret', { mode: 'standard', topic });
      assert.equal(r.status, 200, topic + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 300));
      const t = interpText(r.data);
      assert.ok(t.length > 300, topic + ' 过短(非深度解读): ' + t.length + ' 字');
      const bad = unsupportedTerm(t, c.m);
      assert.ok(!bad, topic + ' 出现未支持事实: ' + bad);
    });
  }
  await check(c.m + ' ' + c.deepTopic + ' deep interpret(真实模型)', async () => {
    const r = await postModel('/api/readings/' + c.m + '/' + id + '/interpret', { mode: 'deep', topic: c.deepTopic });
    assert.equal(r.status, 200, c.deepTopic + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 300));
    const t = interpText(r.data);
    assert.ok(t.length > 700, 'deep 输出过短: ' + t.length + ' 字');
    const bad = unsupportedTerm(t, c.m);
    assert.ok(!bad, 'deep 出现未支持事实: ' + bad);
  });
  await check(c.m + ' follow-up 文化追问(真实模型,继续 topic 上下文)', async () => {
    const r = await postModel('/api/readings/' + c.m + '/' + id + '/chat', { message: c.m === 'bazi' ? '这对考试有什么影响?' : c.m === 'liuren' ? '三传里哪个更关键?' : '变卦的象征是什么?', topic: 'study' });
    assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
    assert.ok((r.data.response?.message ?? '').length > 0);
  });
}

console.log('=== §76:timing 能力边界(确定性) ===');
const l = await post('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '南京' });
await check('liuren「我什么时候结婚?」→ 边界回复,无日期猜测', async () => {
  const r = await post('/api/readings/liuren/' + l.data.readingId + '/chat', { message: '我什么时候结婚?' });
  assert.equal(r.status, 200);
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('当前版本没有计算足以支持具体时间/应期判断的确定性特征'), msg);
  assert.ok(!/d{4}年/.test(msg), '不得猜测年份');
});

console.log('');
console.log('e2e-stage6k: ' + passed + ' checks PASS');
if (passed < 16) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6-K E2E PASS');
