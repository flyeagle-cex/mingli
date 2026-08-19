/**
 * e2e-stage7.mjs(Stage 7-L,§39)—— 核心 E2E Smoke(Flow A-E)
 * 需运行 server(3199)。Flow B 的 follow-up chat 为真实 DeepSeek。
 */
import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:3199';
let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function post(path, body, cookies) {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookies ? { Cookie: cookies } : {}) }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookies: res.headers.getSetCookie ? res.headers.getSetCookie().map((c) => c.split(';')[0]) : [] };
}
async function get(path, cookies) {
  const res = await fetch(BASE + path, { headers: cookies ? { Cookie: cookies } : {} });
  return { status: res.status, text: await res.text() };
}
const ck = (r) => r.setCookies.join('; ');

const user = 'e2e-' + Date.now() + '@test.local';
const reg = await post('/api/auth/register', { email: user, password: 'password123' });
const cookie = ck(reg);
assert.equal(reg.status, 200, JSON.stringify(reg.data));

console.log('=== Flow A:Home→East→Bazi→Reading→History→Favorite→Open Again ===');
await check('A1 bazi create', async () => {
  const r = await post('/api/readings/bazi', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }, cookie);
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  globalThis.baziId = r.data.readingId;
});
await check('A2 history 含 bazi', async () => {
  const r = await get('/api/account/readings', cookie);
  assert.ok(JSON.parse(r.text).readings.some((x) => x.id === globalThis.baziId));
});
await check('A3 favorite', async () => {
  const r = await post('/api/readings/' + globalThis.baziId + '/favorite', {}, cookie);
  assert.equal(r.data.favorite, true);
});
await check('A4 重新打开(历史快照,不重新排盘:GET 200)', async () => {
  const r = await get('/api/readings/bazi/' + globalThis.baziId, cookie);
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('chartId'));
});

console.log('=== Flow B:Liuren→Reading→Follow-up Chat→History ===');
await check('B1 liuren create(中文城市)', async () => {
  const r = await post('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '南京' }, cookie);
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  globalThis.liurenId = r.data.readingId;
});
await check('B2 follow-up chat(真实模型)', async () => {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await post('/api/readings/liuren/' + globalThis.liurenId + '/chat', { message: '三传为什么这样取?' }, cookie);
    if (r.status === 200 && r.data.response?.message?.length > 0) {
      assert.ok(true);
      return;
    }
    await sleep(6000);
  }
  assert.fail('chat 4 次尝试均失败');
});
await check('B3 history 含 liuren', async () => {
  const r = await get('/api/account/readings', cookie);
  assert.ok(JSON.parse(r.text).readings.some((x) => x.id === globalThis.liurenId));
});

console.log('=== Flow C:Astrology→Reading→Share→Public→Revoke ===');
await check('C1 astrology create', async () => {
  const r = await post('/api/readings/astrology', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 }, cookie);
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  globalThis.astroId = r.data.readingId;
});
await check('C2 share + 公开页', async () => {
  const r = await post('/api/readings/' + globalThis.astroId + '/share', {}, cookie);
  assert.equal(r.status, 200);
  globalThis.__astroShareUrl = r.data.url;
  const pub = await get(r.data.url);
  assert.equal(pub.status, 200);
});
await check('C3 revoke → 404', async () => {
  await fetch(BASE + '/api/readings/' + globalThis.astroId + '/share', { method: 'DELETE', headers: { Cookie: cookie } });
  const pub = await get(globalThis.__astroShareUrl);
  assert.ok(!pub.text.includes('分享的解读'), 'revoked 页面泄漏解读内容');
  assert.ok(pub.text.includes('不存在'), 'revoked 页面未渲染 404 UI');
});

console.log('=== Flow D:User B 无法访问 User A ===');
const userB = 'e2e-b-' + Date.now() + '@test.local';
const regB = await post('/api/auth/register', { email: userB, password: 'password123' });
const cookieB = ck(regB);
await check('D1 B 无法 GET A 的 liuren reading', async () => {
  const r = await get('/api/readings/liuren/' + globalThis.liurenId, cookieB);
  assert.equal(r.status, 404);
});
await check('D2 B history 为空(不含 A)', async () => {
  const r = await get('/api/account/readings', cookieB);
  assert.ok(!JSON.parse(r.text).readings.some((x) => x.id === globalThis.liurenId));
});

console.log('=== Flow E:Admin ===');
await check('E1 普通用户 admin API → 403', async () => {
  const r = await get('/api/admin/overview', cookie);
  assert.equal(r.status, 403);
});
await check('E2 匿名 admin API → 403', async () => {
  const r = await get('/api/admin/overview');
  assert.equal(r.status, 403);
});

console.log('');
console.log('e2e-stage7: ' + passed + ' checks PASS');
if (passed < 13) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 7 E2E PASS');
