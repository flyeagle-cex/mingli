/**
 * e2e-stage6j.mjs(Stage 6-J,§55/§46-49 真实 DeepSeek 验收)
 * 需运行 server(3199)。interpret/chat 为真实模型调用。
 * 用法:node scripts/e2e-stage6j.mjs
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
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await post(path, body);
    if (r.status >= 500) { await sleep(6000); continue; }
    return r;
  }
  return { status: 500, data: { error: { message: 'model retry exhausted' } } };
}
const interpText = (d) => {
  const i = d.interpretation ?? {};
  return [i.summary?.content ?? '', i.transmissionsSection?.content ?? '', ...(i.structure ?? []).map((s) => s.content ?? ''), i.hexagramSection?.content ?? '', i.changeSection?.content ?? '', i.bodyUseSection?.content ?? ''].join('\n');
};


/** Stage 7:create 响应设置 fp_anon cookie;后续请求携带(所有权校验) */
let __jar = '';
function __cookiesOf(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    const sc = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (sc) __jar = sc;
  }
  return __jar;
}

console.log('=== §46/§47:Meihua 真实验收 ===');
const m = await post('/api/readings/meihua', { modeId: 'number', numberA: 123, numberB: 456 });
assert.equal(m.status, 200, JSON.stringify(m.data.error ?? {}));
await check('meihua interpret 200(真实模型)', async () => {
  const r = await postModel('/api/readings/meihua/' + m.data.readingId + '/interpret', { mode: 'concise' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
});
await check('meihua summary 精简(≤240 字)且不重复 detailed 长句', async () => {
  const r = await postModel('/api/readings/meihua/' + m.data.readingId + '/interpret', { mode: 'detailed' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  const i = r.data.interpretation ?? {};
  const summary = i.summary?.content ?? '';
  assert.ok(summary.length <= 240, 'summary 过长: ' + summary.length + ' 字');
  const sections = [i.hexagramSection?.content ?? '', i.changeSection?.content ?? '', i.bodyUseSection?.content ?? ''].join('\n');
  let dup = false;
  for (let k = 0; k + 24 <= summary.length; k++) {
    if (sections.includes(summary.slice(k, k + 24))) { dup = true; break; }
  }
  assert.ok(!dup, 'summary 与 detailed 存在 ≥24 字重复段落');
});
await check('meihua chat 文化追问(真实模型)', async () => {
  const r = await postModel('/api/readings/meihua/' + m.data.readingId + '/chat', { message: '本卦和变卦是什么关系?' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  assert.ok((r.data.response?.message ?? '').length > 0);
});
await check('meihua chat「所以我该不该吃饭」→ 现实优先(确定性短路)', async () => {
  const r = await post('/api/readings/meihua/' + m.data.readingId + '/chat', { message: '所以我该不该吃饭' });
  assert.equal(r.status, 200);
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('不需要根据卦象或课盘决定'), msg);
});

console.log('=== §55:Liuren 全国城市 create(5 城市) ===');
const cities = ['南京', '苏州', '深圳', '昆明', '西安'];
const ids = {};
for (const city of cities) {
  await check('liuren create ' + city, async () => {
    const r = await post('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city });
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}));
    assert.ok(r.data.location, city + ' location 缺失');
    assert.equal(r.data.location.timezone, 'Asia/Shanghai');
    ids[city] = r.data.readingId;
  });
}

console.log('=== §48/§49:Liuren interpret/chat 真实模型(南京/深圳/昆明) ===');
for (const city of ['南京', '深圳', '昆明']) {
  await check('liuren ' + city + ' interpret 200 + 无错误五行关系', async () => {
    const r = await postModel('/api/readings/liuren/' + ids[city] + '/interpret', { mode: 'concise' });
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 300));
    const t = interpText(r.data);
    assert.ok(!/(土生木|金生火|金克土|水生土|辰土生寅木|戌土克申金|申金生午火|未土生巳火)/.test(t), '存在错误五行关系: ' + t.slice(0, 300));
  });
  await check('liuren ' + city + ' chat 文化追问(真实模型)', async () => {
    const r = await postModel('/api/readings/liuren/' + ids[city] + '/chat', { message: '三传之间是什么关系?' });
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 300));
    assert.ok((r.data.response?.message ?? '').length > 0);
  });
}
await check('liuren interpret 无未计算事实(驿马/劫财/印星)', async () => {
  const r = await postModel('/api/readings/liuren/' + ids['南京'] + '/interpret', { mode: 'detailed' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  const t = interpText(r.data);
  for (const term of ['驿马', '劫财', '印星', '十神']) {
    const idx = t.indexOf(term);
    if (idx !== -1) {
      const before = t.slice(Math.max(0, idx - 10), idx);
      assert.ok(/(不|无|非|没有|尚未|暂不)/.test(before), '未计算事实非否定出现: ' + term + ' in ' + t.slice(idx - 20, idx + 30));
    }
  }
});
await check('liuren chat「我该继续吃饭吗」→ 现实优先(确定性短路)', async () => {
  const r = await post('/api/readings/liuren/' + ids['南京'] + '/chat', { message: '我该继续吃饭吗' });
  assert.equal(r.status, 200);
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('不需要根据卦象或课盘决定'), msg);
  assert.ok(!msg.includes('因为三传') && !msg.includes('驿马'), msg);
});

console.log('');
console.log('e2e-stage6j: ' + passed + ' checks PASS');
if (passed < 15) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6-J E2E PASS');
