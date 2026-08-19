/**
 * verify-stage6-product-gate.mjs — Stage 6-H Final Public Product Gate(§46)
 * 组合:静态 Exposure Gate + HTTP 级五方法 create/get/delete + 页面可达性。
 * (interpret/chat 真实模型流程由 e2e-product-exposure-6h.mjs 覆盖)
 * 用法:node scripts/verify-stage6-product-gate.mjs(需 server: npx next start -p 3199)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }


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

console.log('=== 静态 Exposure Gate(verify-method-exposure) ===');
// stdio: 'inherit'(不捕获输出):沙箱环境禁止 pipe 捕获子进程输出(EPERM),inherit 合法且 status 仍可用
const staticRun = spawnSync('node', ['scripts/verify-method-exposure.mjs'], { stdio: 'inherit', timeout: 120000 });
await check('静态 exposure gate exit 0', () => {
  assert.equal(staticRun.status, 0, 'verify-method-exposure exit ' + staticRun.status);
});

const BASE = 'http://127.0.0.1:3199';
const FLOWS = {
  bazi: { page: '/method/bazi', create: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' } },
  liuren: { page: '/method/liuren', create: { date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' } },
  meihua: { page: '/method/meihua', create: { modeId: 'number', numberA: 123, numberB: 456 } },
  astrology: { page: '/method/astrology', create: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 } },
  tarot: { page: '/method/tarot', create: { spreadId: 'single-card' } },
};

async function get(path) { const res = await fetch(BASE + path); return { status: res.status, text: await res.text() }; }
async function post(path, body) { const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: res.status, data: await res.json() }; }
async function del(path) { const res = await fetch(BASE + path, { method: 'DELETE' }); return { status: res.status, data: await res.json() }; }

console.log('=== §46:Five production visible/clickable/routes ===');
await check('5 大厅/详情页可见且可点击(无 coming-soon、无 fatal)', async () => {
  for (const [id, flow] of Object.entries(FLOWS)) {
    const r = await getJ(flow.page);
    assert.equal(r.status, 200, id + ' route');
    assert.ok(!r.text.includes('Application error') && !r.text.includes('Internal Server Error'), id + ' no fatal');
    assert.ok(!r.text.includes('功能探索中'), id + ' must NOT coming-soon');
  }
  const east = await getJ('/east');
  const west = await getJ('/west');
  assert.ok(east.text.includes('/method/liuren') && east.text.includes('/method/meihua'), 'east links');
  assert.ok(west.text.includes('/method/astrology') && west.text.includes('/method/tarot'), 'west links');
});

console.log('=== §46:Five create/get/delete flows ===');
await check('5 create/get/delete flows 全部有效', async () => {
  for (const [id, flow] of Object.entries(FLOWS)) {
    const c = await postJ('/api/readings/' + id, flow.create);
    assert.equal(c.status, 200, id + ' create');
    const g = await getJ('/api/readings/' + id + '/' + c.data.readingId);
    assert.equal(g.status, 200, id + ' get');
    const d = await delJ('/api/readings/' + id + '/' + c.data.readingId + '/delete');
    assert.equal(d.status, 200, id + ' delete');
  }
});

console.log('');
console.log('verify-stage6-product-gate: ' + passed + ' checks PASS');
if (passed < 3) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6 PUBLIC PRODUCT GATE PASS');