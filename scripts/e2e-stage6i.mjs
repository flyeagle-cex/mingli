/**
 * e2e-stage6i.mjs — Stage 6-I Browser/API E2E(§48 E2E-01..15 + §49 中文城市验收矩阵)
 * 需运行 server(npx next start -p 3199);interpret/chat 为真实 DeepSeek 调用。
 * 用法:node scripts/e2e-stage6i.mjs
 */
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:3199';

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }
async function get(path) { const res = await fetch(BASE + path, { headers: __jar ? { Cookie: __jar } : {} });
    __cookiesOf(res); return { status: res.status, text: await res.text() }; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function post(path, body) {
  // 429(30/60s 滑动窗口限流):等待窗口老化后重试(至少 12s/次,最多 6 次)
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(__jar ? { Cookie: __jar } : {}) }, body: JSON.stringify(body) });
    __cookiesOf(res);
    const data = await res.json();
    if (res.status === 429 && data.error?.retryAfterMs) {
      await sleep(Math.min(Math.max(data.error.retryAfterMs, 12000) + 1000, 70000));
      continue;
    }
    return { status: res.status, data };
  }
  return { status: 429, data: { error: { code: 'RATE_LIMITED', message: 'retry exhausted' } } };
}

const LIUREN_BODY = (city) => ({ date: '2026-08-15', time: '16:00', city });

/** interpret/chat 用:真实模型偶发瞬时失败(provider 抖动)→ 500/502 重试至多 2 次 */
async function postModel(path, body) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await post(path, body);
    if (r.status >= 500) { await sleep(6000); continue; }
    return r;
  }
  return { status: 500, data: { error: { message: 'model retry exhausted' } } };
}


/** Stage 7:create 响应设置 fp_anon cookie;后续请求携带(所有权校验) */
let __jar = '';
function __cookiesOf(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    const sc = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    if (sc) __jar = sc;
  }
  return __jar;
}

console.log('=== E2E-01:Meihua visible(Home + East) ===');
await check('E2E-01:Meihua 首页 + 东方大厅可见可点击', async () => {
  const home = await get('/');
  const east = await get('/east');
  assert.equal(home.status, 200); assert.equal(east.status, 200);
  assert.ok(home.text.includes('/method/meihua'), '首页无 Meihua 入口');
  assert.ok(east.text.includes('/method/meihua'), '东方大厅无 Meihua 入口');
});

console.log('=== E2E-02..04:Meihua number/time + interpret/chat ===');
let meihuaId;
await check('E2E-02:Meihua number create 200', async () => {
  const r = await post('/api/readings/meihua', { modeId: 'number', numberA: 123, numberB: 456 });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  meihuaId = r.data.readingId;
  assert.ok(meihuaId);
});
await check('E2E-03:Meihua time create 200', async () => {
  const r = await post('/api/readings/meihua', { modeId: 'time', date: '2026-08-15', time: '16:00' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
});
await check('E2E-04a:Meihua interpret 200(真实模型)', async () => {
  const r = await postModel('/api/readings/meihua/' + meihuaId + '/interpret', { mode: 'concise' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  assert.ok(r.data.interpretation, 'interpretation 缺失');
});
await check('E2E-04b:Meihua chat 200(同 divinationId,不重起卦)', async () => {
  const r = await postModel('/api/readings/meihua/' + meihuaId + '/chat', { message: '刚才我的本卦是什么?' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  assert.ok(r.data.response?.message?.length > 0, 'chat message 缺失');
});

console.log('=== E2E-05..08:Liuren 上海/南京/北京/昆明 create ===');
const LIUREN_CREATE_CITIES = ['上海', '南京', '北京', '昆明'];
const liurenIds = {};
for (const city of LIUREN_CREATE_CITIES) {
  await check('E2E-0' + (LIUREN_CREATE_CITIES.indexOf(city) + 5) + ':Liuren ' + city + ' create 200 + location', async () => {
    const r = await post('/api/readings/liuren', LIUREN_BODY(city));
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}));
    assert.ok(r.data.readingId, city + ' readingId 缺失');
    assert.ok(r.data.location, city + ' location 缺失');
    assert.equal(r.data.location.timezone, 'Asia/Shanghai', city + ' timezone(§26)');
    liurenIds[city] = r.data.readingId;
  });
}

console.log('=== E2E-09..10:Liuren 南京 interpret/chat(真实模型) ===');
await check('E2E-09:Liuren 南京 interpret 200 + citation', async () => {
  const r = await postModel('/api/readings/liuren/' + liurenIds['南京'] + '/interpret', { mode: 'concise' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  assert.ok(r.data.interpretation?.sources?.length > 0, 'citation trace 缺失');
});
await check('E2E-10:Liuren 南京 chat 200(same reading truth)', async () => {
  const r = await postModel('/api/readings/liuren/' + liurenIds['南京'] + '/chat', { message: '刚才我的三传是什么?' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}).slice(0, 300));
  assert.ok(r.data.response?.message?.length > 0, 'chat message 缺失');
});

console.log('=== E2E-11..13:中文别名 ===');
for (const alias of ['南京市', '江苏南京', '北京市']) {
  await check('E2E-1' + (['南京市', '江苏南京', '北京市'].indexOf(alias) + 1) + ':' + alias + ' create 200', async () => {
    const r = await post('/api/readings/liuren', LIUREN_BODY(alias));
    assert.equal(r.status, 200, alias + ': ' + JSON.stringify(r.data.error ?? {}));
    assert.equal(r.data.location?.cityZh, alias === '北京市' ? '北京市' : '南京市', alias + ' cityZh');
  });
}

console.log('=== E2E-14..15:invalid city 中文错误 + 无上海回退 ===');
await check('E2E-14:invalid city → 400 中文结构化错误', async () => {
  const r = await post('/api/readings/liuren', LIUREN_BODY('测试不存在城市XYZ'));
  assert.equal(r.status, 400);
  assert.equal(r.data.error?.code, 'VALIDATION_ERROR');
  assert.ok(r.data.error?.message.includes('未找到该城市'), JSON.stringify(r.data));
});
await check('E2E-15:invalid city 不回退上海(无 reading/location)', async () => {
  const r = await post('/api/readings/liuren', LIUREN_BODY('测试不存在城市XYZ'));
  assert.equal(r.status, 400);
  assert.ok(!r.data.readingId, '不得创建 reading');
  assert.ok(!r.data.location, '不得回退任何 location(含上海)');
});

console.log('=== §49:完整中文城市验收矩阵(8 城市 create + 京昆 interpret/chat) ===');
for (const city of ['广州', '成都', '杭州', '西安']) {
  await check('§49 ' + city + ' create 200', async () => {
    const r = await post('/api/readings/liuren', LIUREN_BODY(city));
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}));
    liurenIds[city] = r.data.readingId;
  });
}
for (const city of ['北京', '昆明']) {
  await check('§49 ' + city + ' interpret 200(真实模型)', async () => {
    const r = await postModel('/api/readings/liuren/' + liurenIds[city] + '/interpret', { mode: 'concise' });
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 300));
  });
  await check('§49 ' + city + ' chat 200(真实模型)', async () => {
    const r = await postModel('/api/readings/liuren/' + liurenIds[city] + '/chat', { message: '这盘面的初传是什么?' });
    assert.equal(r.status, 200, city + ': ' + JSON.stringify(r.data.error ?? {}).slice(0, 300));
    assert.ok(r.data.response?.message?.length > 0, city + ' chat message 缺失');
  });
}

console.log('');
console.log('e2e-stage6i: ' + passed + ' checks PASS');
if (passed < 20) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6-I E2E PASS');
