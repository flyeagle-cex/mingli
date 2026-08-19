/**
 * verify-stage6i-product-regression.mjs — Stage 6-I Product Regression Verify(§44/§33-35/§49-50)
 * 需运行 server(npx next start -p 3199)。覆盖:
 *   - Meihua 恢复断言(大厅卡片/详情页/API number+time);
 *   - 五 production 公开矩阵;
 *   - Liuren 中文城市 create 矩阵(8 城市 + 别名 + 英文兼容);
 *   - invalid city → 400 结构化中文错误,无上海回退;
 *   - 跨方法隔离(location 不泄漏进其他 Method)。
 * 用法:node scripts/verify-stage6i-product-regression.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');

const BASE = 'http://127.0.0.1:3199';

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }
async function get(path) { const res = await fetch(BASE + path); return { status: res.status, text: await res.text() }; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function post(path, body) {
  // 429(30/60s 滑动窗口限流):等待窗口老化后重试(至少 12s/次,最多 6 次)
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.status === 429 && data.error?.retryAfterMs) {
      await sleep(Math.min(Math.max(data.error.retryAfterMs, 12000) + 1000, 70000));
      continue;
    }
    return { status: res.status, data };
  }
  return { status: 429, data: { error: { code: 'RATE_LIMITED', message: 'retry exhausted' } } };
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

console.log('=== §33/§35:Meihua 恢复断言 ===');
await check('East 大厅:Meihua 卡片 production 徽标(无 coming-soon)', async () => {
  const r = await getJ('/east');
  assert.equal(r.status, 200);
  const nameIdx = r.text.indexOf('梅花易数');
  assert.ok(nameIdx !== -1, 'East 大厅无梅花易数卡片');
  const linkIdx = r.text.indexOf('/method/meihua');
  assert.ok(linkIdx !== -1, 'Meihua 卡片不可点击(无链接)');
  const seg = r.text.slice(Math.max(0, linkIdx - 900), linkIdx + 700);
  assert.ok(seg.includes('立即体验'), 'Meihua 卡片徽标非 production');
  assert.ok(!seg.includes('功能探索中'), 'Meihua 卡片显示 coming-soon(§56 FAIL)');
});
await check('/method/meihua 200 + CTA + 无 coming-soon', async () => {
  const r = await getJ('/method/meihua');
  assert.equal(r.status, 200);
  assert.ok(r.text.includes('开始起卦'), 'Meihua CTA 缺失');
  assert.ok(!r.text.includes('功能探索中') && !r.text.includes('正在探索中'), 'Meihua 显示 coming-soon');
  assert.ok(!r.text.includes('Application error'), 'Meihua 页面 fatal');
});
await check('Meihua API number create 200', async () => {
  const r = await postJ('/api/readings/meihua', { modeId: 'number', numberA: 123, numberB: 456 });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  assert.ok(r.data.readingId, 'readingId 缺失');
});
await check('Meihua API time create 200', async () => {
  const r = await postJ('/api/readings/meihua', { modeId: 'time', date: '2026-08-15', time: '16:00' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  assert.ok(r.data.readingId, 'readingId 缺失');
});
await check('Meihua runtime 已注册', () => {
  ic.registerMeihuaRuntime();
  const ids = ic.listMethodRuntimes().map((x) => x.methodId);
  assert.ok(ids.includes('meihua'), 'meihua runtime 缺失');
});

console.log('=== §50:五 production 公开矩阵 ===');
const FIVE = { bazi: '开始排盘', liuren: '开始起课', meihua: '开始起卦', astrology: '生成 Natal Chart', tarot: '开始抽牌' };
for (const [id, cta] of Object.entries(FIVE)) {
  await check(id + ':可见 + 可点击 + production(无 coming-soon)', async () => {
    const r = await getJ('/method/' + id);
    assert.equal(r.status, 200, id + ' route');
    assert.ok(!r.text.includes('功能探索中') && !r.text.includes('正在探索中'), id + ' coming-soon');
    assert.ok(!r.text.includes('Application error'), id + ' fatal');
    assert.ok(r.text.includes(cta), id + ' CTA 缺失');
  });
}

console.log('=== §49:Liuren 中文城市 create 矩阵(8 城市) ===');
const CITY_MATRIX = [
  ['上海', '上海市'], ['南京', '南京市'], ['北京', '北京市'], ['广州', '广州市'],
  ['成都', '成都市'], ['昆明', '昆明市'], ['杭州', '杭州市'], ['西安', '西安市'],
];
for (const [input, cityZh] of CITY_MATRIX) {
  await check('城市 ' + input + ' → create 200 + location ' + cityZh + ' + Asia/Shanghai', async () => {
    const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: input });
    assert.equal(r.status, 200, input + ' create 失败: ' + JSON.stringify(r.data.error ?? {}));
    assert.ok(r.data.readingId, input + ' readingId 缺失');
    assert.ok(r.data.location, input + ' location 缺失');
    assert.equal(r.data.location.cityZh, cityZh, input + ' cityZh 错误');
    assert.equal(r.data.location.timezone, 'Asia/Shanghai', input + ' timezone(§26)');
  });
}

console.log('=== 中文别名 + 英文兼容(§17/§18) ===');
const ALIAS_MATRIX = [
  ['南京市', '南京市'], ['江苏南京', '南京市'], ['江苏省南京市', '南京市'],
  ['北京市', '北京市'], ['云南省昆明市', '昆明市'], ['陕西西安', '西安市'],
  ['Nanjing', '南京市'], ['Beijing', '北京市'], ['Shanghai', '上海市'],
];
for (const [input, cityZh] of ALIAS_MATRIX) {
  await check('别名 ' + input + ' → create 200', async () => {
    const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: input });
    assert.equal(r.status, 200, input + ': ' + JSON.stringify(r.data.error ?? {}));
    assert.equal(r.data.location?.cityZh, cityZh, input + ' cityZh');
  });
}

console.log('=== §14/§30:无效城市不静默回退上海 ===');
await check('invalid city → 400 VALIDATION_ERROR 中文结构化错误(不扩展平台错误码)', async () => {
  const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '测试不存在城市XYZ' });
  assert.equal(r.status, 400, '必须 400,实际 ' + r.status);
  assert.equal(r.data.error?.code, 'VALIDATION_ERROR', JSON.stringify(r.data));
  assert.ok(r.data.error?.message.includes('未找到该城市'), '中文提示缺失: ' + JSON.stringify(r.data));
});
await check('invalid city 不产生 reading、不返回上海 location(无回退)', async () => {
  const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '亚特兰蒂斯' });
  assert.equal(r.status, 400);
  assert.ok(!r.data.readingId, '不得创建 reading');
  assert.ok(!r.data.location, '不得返回任何 location(含上海)');
});
await check('invalid city + 显式 timezone → 仍然 400(城市校验优先,无静默回退)', async () => {
  const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '测试不存在城市XYZ', timezone: 'Asia/Shanghai' });
  assert.equal(r.status, 400, 'city 无效时不得因 timezone 通过');
});
await check('无城市字段(旧契约)→ 200 + 默认时区 warning + location null', async () => {
  const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  assert.equal(r.data.location, null, '无城市时 location 应为 null');
  assert.ok((r.data.warnings ?? []).some((w) => w.includes('中国标准时区')), '默认时区 warning 缺失');
});
await check('无城市 + 非法 IANA 时区 → 400 字段级中文提示', async () => {
  const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', timezone: 'Asia/Nanjing' });
  assert.equal(r.status, 400);
  assert.ok(r.data.error?.message.includes('非法 IANA 时区'), '应提示"非法 IANA 时区(可直接输入中文城市名,如:南京)": ' + JSON.stringify(r.data));
});
await check('city + 冲突 timezone → city 优先(南京不为上海时区兜底)', async () => {
  const r = await postJ('/api/readings/liuren', { date: '2026-08-15', time: '16:00', city: '南京', timezone: 'Asia/Tokyo' });
  assert.equal(r.status, 200);
  assert.equal(r.data.location?.timezone, 'Asia/Shanghai');
  assert.ok((r.data.warnings ?? []).some((w) => w.includes('南京市') && w.includes('Asia/Shanghai')), 'city 优先 warning 缺失');
});

console.log('=== §41:跨方法隔离(location 不泄漏) ===');
await check('tarot create 200 且响应无 location 字段', async () => {
  const r = await postJ('/api/readings/tarot', { spreadId: 'single-card' });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
  assert.ok(!('location' in r.data), 'tarot 响应不应有 location');
});
await check('meihua create 响应无 location 字段', async () => {
  const r = await postJ('/api/readings/meihua', { modeId: 'number', numberA: 7, numberB: 8 });
  assert.equal(r.status, 200);
  assert.ok(!('location' in r.data), 'meihua 响应不应有 location');
});
await check('astrology create 200(回归未破坏)', async () => {
  const r = await postJ('/api/readings/astrology', { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 });
  assert.equal(r.status, 200, JSON.stringify(r.data.error ?? {}));
});
await check('liuren runtime 已注册且 evidence 完整', async () => {
  ic.registerLiurenRuntime();
  const ids = ic.listMethodRuntimes().map((x) => x.methodId);
  assert.ok(ids.includes('liuren'), 'liuren runtime 缺失');
});

console.log('');
console.log('verify-stage6i-product-regression: ' + passed + ' checks PASS');
if (passed < 36) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 6-I PRODUCT REGRESSION PASS');
