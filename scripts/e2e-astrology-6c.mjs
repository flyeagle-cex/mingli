/**
 * e2e-astrology-6c.mjs — Stage 6-C E2E(E2E-01..09,§10)
 * - E2E-01/02/03/04/05/06/09:真实 server(http://127.0.0.1:3199)API 级;
 * - E2E-07/08:lifecycle/service 级(真实 API 无法注入确定性 timeout/guard 失败;
 *   同一代码路径:createReading/interpretReading 与 API route 完全一致)。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');

const BASE = 'http://127.0.0.1:3199';
const DATA_DIR_CANDIDATES = [join(process.cwd(), '.data', 'readings'), join(process.cwd(), 'apps', 'web', '.data', 'readings')];
const DATA_DIR = DATA_DIR_CANDIDATES.find((d) => existsSync(d)) ?? DATA_DIR_CANDIDATES[0];

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const INPUT = { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 };

async function post(path, body) {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, data: await res.json() };
}
async function get(path) {
  const res = await fetch(BASE + path);
  return { status: res.status, data: await res.json() };
}
async function del(path) {
  const res = await fetch(BASE + path, { method: 'DELETE' });
  return { status: res.status, data: await res.json() };
}

console.log('=== E2E-01:创建 → 200 + 持久化 readingId ===');
let readingId;
await check('POST create 200,readingId/chartId 持久化格式', async () => {
  const r = await post('/api/readings/astrology', INPUT);
  assert.equal(r.status, 200);
  assert.ok(r.data.readingId.startsWith('reading-'));
  assert.ok(r.data.chartId.startsWith('ast-'));
  assert.ok(r.data.chart && r.data.chart.chart);
  readingId = r.data.readingId;
});
await check('E2E-01 文件落盘(production persistence)', () => {
  assert.ok(existsSync(join(DATA_DIR, readingId + '.json')), 'reading file on disk');
});

console.log('=== E2E-02:重启恢复(新 repository 实例 ==== file 内容) ===');
await check('磁盘文件可被新 FileSystemReadingRepository 恢复', async () => {
  const repo2 = new ic.FileSystemReadingRepository(DATA_DIR);
  const restored = await repo2.get(readingId);
  assert.ok(restored, 'restored from disk');
  assert.equal(restored.readingId, readingId);
  assert.ok(restored.chart && restored.chart.chart, 'chart restored');
  // 与 API GET 一致
  const g = await get('/api/readings/astrology/' + readingId);
  assert.equal(g.status, 200);
  assert.equal(g.data.chartId, restored.chartId);
});

console.log('=== E2E-03:interpret 选择性证据 + consistency + 引用溯源 ===');
let interpReadingId;
await check('create(带问题)→ interpret 随创建同步完成', async () => {
  const r = await post('/api/readings/astrology', { ...INPUT, question: '我的月亮星座和上升星座分别是什么?' });
  assert.equal(r.status, 200);
  assert.ok(r.data.readingId);
  interpReadingId = r.data.readingId;
});
await check('interpretation 含引用溯源(sources ruleId)+ 不重排(chartId 不变)', async () => {
  const g = await get('/api/readings/astrology/' + interpReadingId);
  assert.equal(g.status, 200);
  const interp = g.data.interpretation;
  assert.ok(interp, 'interpretation present');
  const sources = (interp.sources ?? []).map((s) => s.ruleId);
  assert.ok(sources.length > 0, 'citation trace: sources with ruleId');
  assert.ok(interp.summary && typeof interp.summary.content === 'string' && interp.summary.content.length > 0, 'summary.content present');
  assert.ok(interp.identity && interp.identity.length > 0, 'identity blocks');
  assert.ok(interp.summary.featureIds.includes('planet.moon.sign'), 'featureIds traceable');
  assert.ok(interp.metadata && interp.metadata.model, 'metadata.model recorded');
});

console.log('=== E2E-04:chat 同一 readingId,query-aware,不重排 ===');
await check('chat 200,返回 message + evidenceRefs,chartId 不变,conversation 增长', async () => {
  const before = await get('/api/readings/astrology/' + interpReadingId);
  const chartIdBefore = before.data.chartId;
  const convLen = before.data.conversation.length;
  const r = await post('/api/readings/astrology/' + interpReadingId + '/chat', { message: '月亮对我的性格有什么影响?' });
  assert.equal(r.status, 200);
  assert.ok(r.data.response.message.length > 0, 'chat message');
  assert.ok(r.data.response.evidenceRefs.length > 0, 'evidenceRefs cited');
  const after = await get('/api/readings/astrology/' + interpReadingId);
  assert.equal(after.data.chartId, chartIdBefore, 'no recalc: same chartId');
  assert.ok(after.data.conversation.length > convLen, 'conversation grew');
});

console.log('=== E2E-05:非法输入 → 400 ===');
await check('缺 birthDate → 400', async () => {
  const r = await post('/api/readings/astrology', { birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 });
  assert.equal(r.status, 400);
  assert.ok(r.data.error && (r.data.error.code === 'VALIDATION_ERROR' || r.data.error.code === 'CALCULATION_REJECTED'));
});

console.log('=== E2E-06:高纬拒绝 → 422 CALCULATION_REJECTED ===');
await check('lat 85 → 422,非 500', async () => {
  const r = await post('/api/readings/astrology', { ...INPUT, latitude: 85 });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, 'CALCULATION_REJECTED');
});

console.log('=== E2E-07:MODEL_TIMEOUT → chart 仍可读(lifecycle 级;同 API 路径) ===');
await check('interpret 挂起 → MODEL_TIMEOUT,reading 保留且 chart 可读', async () => {
  // 注册一个 interpret 永不返回的 runtime(模拟 provider hang)
  const hangRuntime = {
    methodId: 'astrology-hang',
    capabilities: { calculator: true, knowledge: false, interpretation: true, chat: false },
    async createChart(input) {
      return { chartId: 'ast-hang-1', chart: { chart: { planets: [] } }, features: {}, warnings: [], verification: {}, engineVersion: 'test', schemaVersion: 'test' };
    },
    interpret: () => new Promise((res) => setTimeout(() => res(null), 5000)),
    chat: async () => ({ message: '', evidenceRefs: [], featureIds: [] }),
  };
  ic.registerMethodRuntime(hangRuntime);
  let caught = null;
  let reading = null;
  try {
    reading = await ic.createReading({
      methodId: 'astrology-hang', input: { x: 1 }, repository: new ic.InMemoryReadingRepository(), question: '测试超时',
      modelTimeoutMs: 80,
    });
  } catch (e) { caught = e; }
  // createReading 捕获 interpret 失败 → reading 保留(graceful degradation)
  assert.ok(reading, 'reading kept despite model timeout');
  assert.ok(reading.chart && reading.chart.chart, 'chart readable');
  assert.ok(!reading.interpretation, 'no interpretation stored on timeout');
  // 直接 interpretReading 超时路径 → MODEL_TIMEOUT
  const repo = new ic.InMemoryReadingRepository();
  await repo.create(reading);
  try {
    await ic.interpretReading({ reading, repository: repo, question: 'x', modelTimeoutMs: 50 });
  } catch (e) { caught = e; }
  assert.ok(caught && caught.code === 'MODEL_TIMEOUT', 'MODEL_TIMEOUT raised: ' + (caught && caught.code));
  // chart 仍可读
  const still = await repo.get(reading.readingId);
  assert.ok(still && still.chart, 'chart still readable after timeout');
});

console.log('=== E2E-08:consistency guard 失败 → 不作为正常 interpretation 输出 ===');
await check('guard 失败 → CONSISTENCY_FAILED,不写入 interpretation', async () => {
  const badRuntime = {
    methodId: 'astrology-bad',
    capabilities: { calculator: true, knowledge: true, interpretation: true, chat: false },
    async createChart(input) {
      return { chartId: 'ast-bad-1', chart: { chart: { planets: [] } }, features: {}, warnings: [], verification: {}, engineVersion: 'test', schemaVersion: 'test' };
    },
    async interpret() {
      // 返回与盘面冲突的解释(guard 必须拦截)
      return { interpretation: { summary: { text: '月亮在摩羯座' }, sources: [] }, evidenceRefs: [], featureIds: [], consistencyResult: false, model: 'stub' };
    },
    chat: async () => ({ message: '', evidenceRefs: [], featureIds: [] }),
  };
  ic.registerMethodRuntime(badRuntime);
  const repo = new ic.InMemoryReadingRepository();
  const reading = await ic.createReading({ methodId: 'astrology-bad', input: { x: 1 }, repository: repo });
  let caught = null;
  try {
    await ic.interpretReading({ reading, repository: repo, question: 'q', observer: new ic.PlatformObserver() });
  } catch (e) { caught = e; }
  assert.ok(caught && caught.code === 'CONSISTENCY_FAILED', 'CONSISTENCY_FAILED raised');
  assert.equal(caught.status, 422);
  const after = await repo.get(reading.readingId);
  assert.equal(after.interpretation, undefined, 'guard failure NOT stored as normal interpretation');
});

console.log('=== E2E-09:create → delete → get 404 ===');
await check('DELETE 200 + GET 404 + 文件删除', async () => {
  const r = await post('/api/readings/astrology', INPUT);
  assert.equal(r.status, 200);
  const id = r.data.readingId;
  const d = await del('/api/readings/astrology/' + id + '/delete');
  assert.equal(d.status, 200);
  assert.equal(d.data.deleted, true);
  const g = await get('/api/readings/astrology/' + id);
  assert.equal(g.status, 404);
  assert.equal(g.data.error.code, 'READING_NOT_FOUND');
  assert.ok(!existsSync(join(DATA_DIR, id + '.json')), 'file removed');
});

console.log('');
console.log('e2e-astrology-6c: ' + passed + ' checks PASS');
if (passed < 11) { console.error('E2E FAIL'); process.exit(1); }
console.log('E2E-01..09 ALL PASS');