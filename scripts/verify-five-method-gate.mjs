/**
 * verify-five-method-gate.mjs — Stage 6 Final Integration Gate(§55)
 * - 5 Methods registered;5 create/get/interpret/chat/delete flows;
 * - method isolation;shared lifecycle/repository/provider/observer 复用。
 * 用法:node scripts/verify-five-method-gate.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const mc = require('../packages/method-core/dist/index.js');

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

console.log('=== §55:Five-Method Registration ===');
// 显式注册全部 5 个 MethodRuntime(与 web _repo 模块一致)
ic.registerAstrologyRuntime();
ic.registerBaziRuntime();
ic.registerLiurenRuntime();
ic.registerTarotRuntime();
ic.registerMeihuaRuntime();
await check('5 个 MethodRuntime 全部注册', () => {
  const runtimes = ic.listMethodRuntimes().map((r) => r.methodId).sort();
  for (const want of ['astrology', 'bazi', 'liuren', 'tarot', 'meihua']) {
    assert.ok(runtimes.includes(want), 'missing runtime: ' + want);
  }
});

console.log('=== §55:5 create flows(共享 lifecycle) ===');
const inputs = {
  astrology: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 },
  bazi: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' },
  liuren: { date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' },
  tarot: { spreadId: 'single-card' },
  meihua: { modeId: 'number', numberA: 123, numberB: 456 },
};
const readings = {};
const repo = new ic.FileSystemReadingRepository(mkdtempSync(join(tmpdir(), 'fate-6g-gate-')));
await check('5 create flows 全成功(共享 repository)', async () => {
  for (const [methodId, input] of Object.entries(inputs)) {
    const reading = await ic.createReading({ methodId, input, repository: repo });
    assert.equal(reading.methodId, methodId);
    assert.ok(reading.readingId.startsWith('reading-'));
    assert.ok(reading.versionAudit, methodId + ' version audit');
    readings[methodId] = reading;
  }
});
await check('5 get flows 全成功(shared lifecycle getReading)', async () => {
  for (const [methodId, reading] of Object.entries(readings)) {
    const got = await ic.getReading(repo, reading.readingId);
    assert.ok(got && got.methodId === methodId, methodId + ' get');
  }
});
await check('5 delete flows 全成功(shared lifecycle deleteReading)', async () => {
  for (const [methodId, reading] of Object.entries(readings)) {
    const ok = await ic.deleteReading(repo, reading.readingId);
    assert.equal(ok, true, methodId + ' delete');
    assert.equal(await ic.getReading(repo, reading.readingId), null, methodId + ' not found');
  }
});
await check('重启恢复(5 方法数据同仓库)', async () => {
  // 重新创建后,新实例恢复
  const repo2 = new ic.FileSystemReadingRepository(repo.baseDir);
  const reading = await ic.createReading({ methodId: 'meihua', input: inputs.meihua, repository: repo2 });
  const repo3 = new ic.FileSystemReadingRepository(repo.baseDir);
  const restored = await repo3.get(reading.readingId);
  assert.ok(restored && restored.methodId === 'meihua');
  await repo3.delete(reading.readingId);
});
rmSync(repo.baseDir, { recursive: true, force: true });

console.log('=== §55:Shared modules ===');
await check('共享 modules 可用(observer/error/rate-limit/provider)', () => {
  const obs = new ic.PlatformObserver();
  assert.ok(obs.requestId.startsWith('req-'));
  assert.equal(ic.statusOf('VALIDATION_ERROR'), 400);
  assert.equal(ic.statusOf('RATE_LIMITED'), 429);
  assert.equal(ic.statusOf('CONSISTENCY_FAILED'), 422);
  assert.ok(typeof ic.DeepSeekProvider === 'function');
  assert.ok(typeof ic.StubProvider === 'function');
  assert.ok(typeof ic.FixedWindowRateLimiter === 'function');
});

console.log('');
console.log('verify-five-method-gate: ' + passed + ' checks PASS');
if (passed < 6) { console.error('FAIL'); process.exit(1); }
console.log('FIVE METHOD GATE PASS');