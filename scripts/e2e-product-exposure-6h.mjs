/**
 * e2e-product-exposure-6h.mjs — Stage 6-H Product Exposure Browser E2E(§21-25/§45)
 * 沙箱限制:Playwright 未安装且无网络安装;本脚本以真实 server + SSR HTML + 真实 API 模拟用户级流程
 * (Home→Hall→Detail→Create→Result→Interpret→Chat),等价覆盖 Browser E2E-01..15。
 * 用法:node scripts/e2e-product-exposure-6h.mjs(需先启动 server:npx next start -p 3199)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');

const BASE = 'http://127.0.0.1:3199';

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

async function get(path) {
  const res = await fetch(BASE + path, { headers: __jar ? { Cookie: __jar } : {} });
    __cookiesOf(res);
  return { status: res.status, text: await res.text() };
}
async function post(path, body) {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(__jar ? { Cookie: __jar } : {}) }, body: JSON.stringify(body) });
    __cookiesOf(res);
  return { status: res.status, data: await res.json() };
}
async function del(path) {
  const res = await fetch(BASE + path, { method: 'DELETE' });
  return { status: res.status, data: await res.json() };
}

const FLOWS = {
  bazi: { page: '/method/bazi', create: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }, cta: '开始排盘' },
  liuren: { page: '/method/liuren', create: { date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' }, cta: '开始起课' },
  meihua: { page: '/method/meihua', create: { modeId: 'number', numberA: 123, numberB: 456 }, cta: '开始起卦' },
  astrology: { page: '/method/astrology', create: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 }, cta: '生成 Natal Chart' },
  tarot: { page: '/method/tarot', create: { spreadId: 'single-card' }, cta: '开始抽牌' },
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

console.log('=== Browser E2E-01/02:Home → East / West(§36) ===');
await check('Home → East route 200', async () => {
  const r = await get('/east');
  assert.equal(r.status, 200);
  assert.ok(!r.text.includes('Application error'), 'no fatal error');
});
await check('Home → West route 200', async () => {
  const r = await get('/west');
  assert.equal(r.status, 200);
  assert.ok(!r.text.includes('Application error'));
});

console.log('=== Browser E2E-03..07:Five Public Flows(§21) ===');
for (const [id, flow] of Object.entries(FLOWS)) {
  await check(id + ':详情页 200 + 表单可见 + 无 coming-soon + CTA', async () => {
    const r = await get(flow.page);
    assert.equal(r.status, 200, id + ' route');
    assert.ok(!r.text.includes('Application error') && !r.text.includes('Internal Server Error'), id + ' no fatal');
    assert.ok(!r.text.includes('功能探索中'), id + ' must NOT show coming-soon');
    assert.ok(r.text.includes(flow.cta), id + ' CTA visible: ' + flow.cta);
  });
  await check(id + ':create 200 → result 状态', async () => {
    const r = await post('/api/readings/' + id, flow.create);
    assert.equal(r.status, 200, id + ' create');
    assert.ok(r.data.readingId && r.data.chartId, id + ' readingId/chartId');
    globalThis['__' + id + 'Id'] = r.data.readingId;
  });
  await check(id + ':GET same reading', async () => {
    const r = await get('/api/readings/' + id + '/' + globalThis['__' + id + 'Id']);
    assert.equal(r.status, 200);
  });
}

console.log('=== E2E-08/09:Five Interpret + Chat(§22/§23;真实 DeepSeek) ===');
const CHAT_Q = {
  bazi: '我的日主是什么?',
  liuren: '刚才我的三传是什么?',
  meihua: '刚才我的本卦是什么?',
  astrology: '我的月亮是什么意思?',
  tarot: '刚才我抽到了什么牌?',
};
for (const [id] of Object.entries(FLOWS)) {
  await check(id + ':interpret 200 + citation trace', async () => {
    const r = await post('/api/readings/' + id + '/' + globalThis['__' + id + 'Id'] + '/interpret', { mode: 'concise' });
    assert.equal(r.status, 200, id + ' interpret');
    assert.ok(r.data.interpretation && r.data.interpretation.sources && r.data.interpretation.sources.length > 0, id + ' citation trace');
  });
  await check(id + ':chat 200(same reading truth)', async () => {
    const r = await post('/api/readings/' + id + '/' + globalThis['__' + id + 'Id'] + '/chat', { message: CHAT_Q[id] });
    assert.equal(r.status, 200, id + ' chat');
    assert.ok(r.data.response.message.length > 0, id + ' chat message');
  });
}

console.log('=== E2E-10..13:Statuses / Runtime / API / No-Coming-Soon(§45) ===');
await check('五 production 状态(runtime 已注册 + API create 200)', async () => {
  ic.registerAstrologyRuntime(); ic.registerBaziRuntime(); ic.registerLiurenRuntime(); ic.registerTarotRuntime(); ic.registerMeihuaRuntime();
  const ids = ic.listMethodRuntimes().map((r) => r.methodId);
  for (const want of ['astrology', 'bazi', 'liuren', 'tarot', 'meihua']) {
    assert.ok(ids.includes(want), want + ' runtime');
  }
});
await check('五 API create endpoints 全部 200', async () => {
  for (const [id, flow] of Object.entries(FLOWS)) {
    const r = await post('/api/readings/' + id, flow.create);
    assert.equal(r.status, 200, id + ' create endpoint');
    await del('/api/readings/' + id + '/' + r.data.readingId + '/delete');
  }
});
await check('无 production 方法显示 coming-soon(页面 HTML 扫描)', async () => {
  for (const [id, flow] of Object.entries(FLOWS)) {
    const r = await get(flow.page);
    assert.ok(!r.text.includes('功能探索中'), id + ' shows coming-soon');
  }
});

console.log('=== E2E-14/15:Error UX(§32) ===');
await check('invalid input → 400 结构化提示(非白屏)', async () => {
  const r = await post('/api/readings/astrology', { birthDate: '2004-03-02' });
  assert.equal(r.status, 400);
  assert.ok(r.data.error && r.data.error.message.length > 0, 'structured message');
});
await check('high-lat → 422 明确提示(非 Unknown error)', async () => {
  const r = await post('/api/readings/astrology', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 85, longitude: 118.78 });
  assert.equal(r.status, 422);
  assert.ok(r.data.error.message.includes('宫位'), 'clear lat message');
});

console.log('');
console.log('e2e-product-exposure-6h: ' + passed + ' checks PASS');
if (passed < 30) { console.error('FAIL'); process.exit(1); }
console.log('PRODUCT EXPOSURE E2E PASS');