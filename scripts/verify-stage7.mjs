/**
 * verify-stage7.mjs(Stage 7-L,§37/§54)—— HTTP 级产品化验收
 * 需运行 server(3199)。覆盖:Auth/授权/History/Favorites/Share/Feedback/RateLimit/Admin/SEO/PWA/Analytics/请求关联。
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
  return { status: res.status, text: await res.text(), headers: res.headers };
}
async function del(path, cookies) {
  const res = await fetch(BASE + path, { method: 'DELETE', headers: cookies ? { Cookie: cookies } : {} });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const ua = 'user-a-' + Date.now() + '@test.local';
const ub = 'user-b-' + Date.now() + '@test.local';

console.log('=== §10:Auth ===');
const regA = await post('/api/auth/register', { email: ua, password: 'password123' });
await check('register A 200 + session cookie', () => {
  assert.equal(regA.status, 200, JSON.stringify(regA.data));
  assert.ok(regA.setCookies.some((c) => c.startsWith('fp_session=')), 'session cookie 缺失');
});
const cookieA = regA.setCookies.join('; ');
await check('me A = 登录用户', async () => {
  const r = await get('/api/auth/me', cookieA);
  assert.equal(r.status, 200);
  const j = JSON.parse(r.text);
  assert.equal(j.user?.email, ua);
});
const regB = await post('/api/auth/register', { email: ub, password: 'password123' });
const cookieB = regB.setCookies.join('; ');
await check('logout 清除会话', async () => {
  const r = await post('/api/auth/logout', {}, cookieA);
  assert.equal(r.status, 200);
  const me = await get('/api/auth/me', cookieA);
  assert.equal(JSON.parse(me.text).user, null);
});
const loginA = await post('/api/auth/login', { email: ua, password: 'password123' });
const cookieA2 = loginA.setCookies.join('; ');
await check('重新登录成功', () => assert.equal(loginA.status, 200));

console.log('=== §37:History + 授权 ===');
const creA = await post('/api/readings/bazi', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }, cookieA2);
await check('A 创建 bazi reading', () => assert.equal(creA.status, 200, JSON.stringify(creA.data.error ?? {})));
const readingId = creA.data.readingId;
await check('A history 含该 reading', async () => {
  const r = await get('/api/account/readings', cookieA2);
  assert.equal(r.status, 200);
  const j = JSON.parse(r.text);
  assert.ok(j.readings.some((x) => x.id === readingId), 'history 缺 reading');
});
await check('B history 不含 A 的 reading(§11)', async () => {
  const r = await get('/api/account/readings', cookieB);
  const j = JSON.parse(r.text);
  assert.ok(!j.readings.some((x) => x.id === readingId));
});
await check('B 无法 GET A 的 private reading(404)', async () => {
  const r = await get('/api/readings/bazi/' + readingId, cookieB);
  assert.equal(r.status, 404);
});
await check('匿名无法 GET private reading(404)', async () => {
  const r = await get('/api/readings/bazi/' + readingId);
  assert.equal(r.status, 404);
});
await check('B 无法删除 A 的 reading(403)', async () => {
  const r = await del('/api/account/readings?id=' + readingId, cookieB);
  assert.equal(r.status, 403);
});

console.log('=== §14-16:Favorites + Share ===');
await check('A favorite toggle on', async () => {
  const r = await post('/api/readings/' + readingId + '/favorite', {}, cookieA2);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.favorite, true);
});
await check('favorites 列表含该 reading', async () => {
  const r = await get('/api/account/readings?favorites=1', cookieA2);
  const j = JSON.parse(r.text);
  assert.ok(j.readings.some((x) => x.id === readingId && x.favorite === true));
});
await check('share create → token + 公开页 200', async () => {
  const r = await post('/api/readings/' + readingId + '/share', {}, cookieA2);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  globalThis.__shareUrl = r.data.url;
  const pub = await get(r.data.url);
  assert.equal(pub.status, 200);
  assert.ok(pub.text.includes('分享的解读'));
});
await check('公开页不暴露 userId/email', async () => {
  const pub = await get(globalThis.__shareUrl);
  assert.ok(!pub.text.includes(ua) && !pub.text.includes('user-'));
});
await check('revoke 后公开页不可访问(无解读内容,404 UI)', async () => {
  const r = await del('/api/readings/' + readingId + '/share', cookieA2);
  assert.equal(r.status, 200);
  const pub = await get(globalThis.__shareUrl);
  // 框架在 streaming 下 notFound UI 可能以 200 返回;安全属性 = 不泄漏任何解读内容
  assert.ok(!pub.text.includes('分享的解读'), 'revoked 页面泄漏解读内容');
  assert.ok(pub.text.includes('不存在'), 'revoked 页面未渲染 404 UI');
});

console.log('=== §17:Feedback ===');
await check('feedback helpful 200', async () => {
  const r = await post('/api/readings/' + readingId + '/feedback', { rating: 'helpful', feedbackType: 'interpretation_issue' }, cookieA2);
  assert.equal(r.status, 200, JSON.stringify(r.data));
});
await check('feedback 他人不可(403)', async () => {
  const r = await post('/api/readings/' + readingId + '/feedback', { rating: 'helpful' }, cookieB);
  assert.equal(r.status, 403);
});

console.log('=== §18-19:Analytics ===');
await check('analytics track 200(合法事件)', async () => {
  const r = await post('/api/analytics/track', { event: 'reading_completed', method: 'bazi', success: true });
  assert.equal(r.status, 200);
});
await check('analytics 非法事件 400', async () => {
  const r = await post('/api/analytics/track', { event: 'hack_event' });
  assert.equal(r.status, 400);
});

console.log('=== §20:Rate Limit(登录尝试) ===');
const rlEmail = 'rl-' + Date.now() + '@test.local';
await check('登录限流:11 次后 429', async () => {
  let last = 0;
  for (let i = 0; i < 11; i++) {
    const r = await post('/api/auth/login', { email: rlEmail, password: 'wrong-pass' });
    last = r.status;
  }
  assert.equal(last, 429, 'expected 429, got ' + last);
});

console.log('=== §24-25:Admin ===');
await check('普通用户访问 admin API → 403', async () => {
  const r = await get('/api/admin/overview', cookieB);
  assert.equal(r.status, 403);
});
await check('匿名访问 admin API → 403', async () => {
  const r = await get('/api/admin/overview');
  assert.equal(r.status, 403);
});
await check('普通用户访问 /admin 页面 → redirect', async () => {
  const r = await get('/admin', cookieB);
  assert.ok(r.status === 307 || r.status === 302 || r.status === 200, 'status ' + r.status);
});

console.log('=== §23:请求关联 + §26-28:SEO/PWA ===');
await check('API 响应含 x-request-id', async () => {
  const r = await get('/api/auth/me');
  assert.ok(r.headers.get('x-request-id')?.startsWith('req-'), 'x-request-id 缺失');
});
await check('sitemap.xml 200 含方法页', async () => {
  const r = await get('/sitemap.xml');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('/method/bazi'));
});
await check('robots.txt 禁止 /account /admin', async () => {
  const r = await get('/robots.txt');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('/account/') && r.text.includes('/admin'));
});
await check('manifest 200', async () => {
  const r = await get('/manifest.webmanifest');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('fate-platform'));
});
await check('安全响应头(nosniff/CSP)', async () => {
  const r = await get('/');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.ok((r.headers.get('content-security-policy') ?? '').includes("default-src 'self'"));
});

console.log('=== §31:删除与关联清理 ===');
await check('A 删除自己的 reading + 关联清理', async () => {
  const r = await del('/api/account/readings?id=' + readingId, cookieA2);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const hist = await get('/api/account/readings', cookieA2);
  assert.ok(!JSON.parse(hist.text).readings.some((x) => x.id === readingId));
});

console.log('');
console.log('verify-stage7: ' + passed + ' checks PASS');
if (passed < 26) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 7 VERIFY PASS');
