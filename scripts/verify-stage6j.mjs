/**
 * verify-stage6j.mjs(Stage 6-J 最终产品回归,§58/§63)
 * 需运行 server(3199)。覆盖:
 * - Location 搜索 API + 全国城市 create(苏州/深圳/大理等);
 * - Liuren 页面中文地点搜索 UI 标记 + 无英文 IANA 主视图;
 * - Decision Boundary 走真实 API chat(确定性短路,不依赖模型);
 * - Meihua/Liuren 页面人类可读标记(SSR 可见部分)。
 * 用法:node scripts/verify-stage6j.mjs
 */
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:3199';
let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { const res = await fetch(BASE + path); const text = await res.text(); return { status: res.status, text, json: () => JSON.parse(text) }; }
async function post(path, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.status === 429 && data.error?.retryAfterMs) { await sleep(Math.min(Math.max(data.error.retryAfterMs, 12000) + 1000, 70000)); continue; }
    return { status: res.status, data };
  }
  return { status: 429, data: { error: { message: 'rate retry exhausted' } } };
}

console.log('=== §45:Location 搜索 API ===');
await check("GET /api/locations/china?q=南 → 候选含 南京市/南通市/南宁市", async () => {
  const r = await get('/api/locations/china?q=' + encodeURIComponent('南') + '&limit=12');
  assert.equal(r.status, 200);
  const j = await r.json();
  const names = j.results.map((x) => x.nameZh);
  for (const want of ['南京市', '南通市', '南宁市']) assert.ok(names.includes(want), JSON.stringify(names));
  assert.ok(j.results[0].displayName.includes('·') || j.results[0].displayName.endsWith('市'), 'displayName 可读');
});
await check("GET /api/locations/china?q=大理 → 大理白族自治州", async () => {
  const r = await get('/api/locations/china?q=' + encodeURIComponent('大理'));
  const j = await r.json();
  assert.ok(j.results.some((x) => x.nameZh === '大理白族自治州'), JSON.stringify(j.results));
});
await check('GET /api/locations/china?q= → 空结果(不报错)', async () => {
  const r = await get('/api/locations/china?q=');
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.results.length, 0);
});

console.log('=== §55/§56:全国城市 create(超出 8 城市) ===');
for (const city of ['苏州', '深圳', '大理', '青岛', '洛阳', '乌鲁木齐']) {
  await check('liuren create 城市 ' + city + ' → 200 + location', async () => {
    const r = await post('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city });
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}));
    assert.ok(r.data.location, city + ' location 缺失');
    assert.equal(r.data.location.timezone, 'Asia/Shanghai', city + ' timezone(技术字段,§24)');
    assert.ok(r.data.location.cityZh.length >= 2);
  });
}

console.log('=== §24/§58:UI 主视图标记(SSR) ===');
await check('liuren 页面:中文地点搜索提示 + 无英文 IANA 框', async () => {
  const r = await get('/method/liuren');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('支持全国地级行政区'), '缺全国地点提示');
  assert.ok(!r.text.includes('时区 (IANA)'), '旧英文 IANA 框仍在');
  assert.ok(r.text.includes('请输入城市,例如:南京、苏州、昆明'), '中文 placeholder 缺失');
});
await check('meihua 页面正常(CTA + 无 fatal)', async () => {
  const r = await get('/method/meihua');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('开始起卦'));
  assert.ok(!r.text.includes('Application error'));
});

console.log('=== §9/§47/§49:Decision Boundary(真实 API chat,确定性短路) ===');
const m = await post('/api/readings/meihua', { modeId: 'number', numberA: 123, numberB: 456 });
assert.equal(m.status, 200);
await check('meihua chat「所以我该不该吃饭」→ 现实优先,不用卦决定', async () => {
  const r = await post('/api/readings/meihua/' + m.data.readingId + '/chat', { message: '所以我该不该吃饭' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('不需要根据卦象或课盘决定'), msg);
  assert.ok(!msg.includes('所以你应该吃饭'), '不得用卦决定吃饭');
});
const l = await post('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '南京' });
assert.equal(l.status, 200);
await check('liuren chat「我该继续吃饭吗」→ 现实优先,不用课盘决定', async () => {
  const r = await post('/api/readings/liuren/' + l.data.readingId + '/chat', { message: '我该继续吃饭吗' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  const msg = r.data.response?.message ?? '';
  assert.ok(msg.includes('不需要根据卦象或课盘决定'), msg);
  assert.ok(!msg.includes('因为三传'), '不得用三传决定吃饭');
});
await check('liuren chat 文化追问正常(不短路,真实模型)', async () => {
  const r = await post('/api/readings/liuren/' + l.data.readingId + '/chat', { message: '三传为什么这样取?' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  assert.ok((r.data.response?.message ?? '').length > 0);
});

console.log('');
console.log('verify-stage6j: ' + passed + ' checks PASS');
if (passed < 12) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6-J VERIFY PASS');
