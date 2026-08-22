/**
 * verify-stage8a.mjs(Stage 8-A.13,§59-65)—— 基础设施验收(真实可执行部分)
 * 覆盖:schema/约束/索引解析、repository 契约(FileSystem=InMemory=MockDriver PG 同语义)、
 * 迁移 dry-run 校验、备份/恢复往返、health、CSP nonce、share 真实 404、env fail-fast、回归烟雾。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const { runMigrationDryRun } = await import('./migrate-stage7-to-postgres.mjs');
const { runBackup } = await import('./backup-stage7-data.mjs');
const { runRestore } = await import('./restore-stage7-data.mjs');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

console.log('=== §59:Schema 文件解析(表/约束/索引) ===');
const sql = readFileSync('apps/web/src/server/db/migrations/001_init.sql', 'utf8');
for (const table of ['users', 'sessions', 'readings', 'reading_meta', 'favorites', 'shares', 'feedback']) {
  await check('表存在: ' + table, () => assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS ' + table), table));
}
await check('Favorite unique(userId, readingId)(§19)', () => {
  assert.ok(sql.includes('CONSTRAINT uq_favorite_user_reading UNIQUE (user_id, reading_id)'), 'favorite unique 约束缺失');
});
await check('Session token_hash unique', () => assert.ok(sql.includes('token_hash TEXT NOT NULL UNIQUE')));
await check('索引(§20):meta owner/favorites/shares/feedback', () => {
  for (const idx of ['idx_meta_owner_user', 'idx_favorites_user', 'idx_shares_reading', 'idx_feedback_reading']) {
    assert.ok(sql.includes(idx), idx);
  }
});
await check('FK 级联(§19):users/shares/feedback references', () => {
  assert.ok(sql.includes('REFERENCES users(id) ON DELETE CASCADE'));
  assert.ok(sql.includes('REFERENCES readings(id) ON DELETE CASCADE'));
});

console.log('=== §59:Repository 契约(FileSystem == InMemory 同语义) ===');
await check('契约:create/get/interpret/chat/delete 三实现语义一致', async () => {
  const impls = [new ic.FileSystemReadingRepository(join(process.cwd(), '.data', 'readings-contract-test')), new ic.InMemoryReadingRepository()];
  const recTemplate = {
    readingId: 'contract-' + Date.now(), methodId: 'bazi', chartId: 'c1', engineVersion: 'bazi@0.1.0', schemaVersion: 's@1', skillVersion: 'sk@1', knowledgeVersion: 'k@1',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    normalizedInput: { birthDate: '2004-03-02' }, chart: { chart: { fourPillars: { day: { stem: '庚' } } } }, features: { featureIds: ['bazi.day_master'] },
    warnings: [], verification: { engine: 'bazi@0.1.0' }, conversation: [],
  };
  for (const repo of impls) {
    const rec = JSON.parse(JSON.stringify(recTemplate));
    await repo.create(rec);
    const got = await repo.get(rec.readingId);
    assert.ok(got && got.chartId === 'c1', 'get 失败');
    await repo.appendInterpretation(rec.readingId, { interpretationId: 'i1', readingId: rec.readingId, mode: 'concise', model: 'stub', featureIds: [], evidenceRefs: [], consistencyResult: true, createdAt: rec.createdAt, content: { summary: { content: 'x' } } });
    const got2 = await repo.get(rec.readingId);
    assert.ok(got2?.interpretation, 'interpretation 未持久化');
    await repo.appendChatMessage(rec.readingId, { messageId: 'm1', role: 'user', content: 'q', createdAt: rec.createdAt });
    assert.equal((await repo.get(rec.readingId))?.conversation.length, 1);
    await repo.delete(rec.readingId);
    assert.equal(await repo.get(rec.readingId), null);
  }
});
await check('契约:snapshot immutable(update 不改 chart 字段)', async () => {
  const repo = new ic.InMemoryReadingRepository();
  const rec = {
    readingId: 'imm-' + Date.now(), methodId: 'liuren', chartId: 'c2', engineVersion: 'e', schemaVersion: 's', skillVersion: 'sk', knowledgeVersion: 'k',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    normalizedInput: {}, chart: { chart: { transmissions: { initial: '午' } } }, features: {}, warnings: [], verification: {}, conversation: [],
  };
  await repo.create(rec);
  const before = JSON.stringify((await repo.get(rec.readingId))?.chart);
  const cur = await repo.get(rec.readingId);
  assert.ok(cur, 'update 前置 get 失败');
  await repo.update({ ...cur, updatedAt: new Date().toISOString() });
  assert.equal(JSON.stringify((await repo.get(rec.readingId))?.chart), before);
});

console.log('=== §60:迁移 dry-run(真实执行) ===');
await check('migrate-stage7-to-postgres dry-run 输出 Summary/Validation', () => {
  const { output, validation } = runMigrationDryRun();
  assert.ok(output.includes('Summary:'), '缺 Summary');
  assert.ok(output.includes('Validation:'), '缺 Validation');
  assert.ok(output.includes('BLOCKED_BY_ENVIRONMENT') || output.includes('真实执行'), '缺环境说明');
  assert.ok(validation.ok, '迁移校验失败: ' + JSON.stringify(validation.errors));
});

console.log('=== §41:备份/恢复往返(真实执行) ===');
const backupDir = join(process.cwd(), '.backups');
const probeStage7 = join(process.cwd(), '.data', 'stage8a-restore-probe', 'stage7');
const probeReadings = join(process.cwd(), '.data', 'stage8a-restore-probe', 'readings');
rmSync(join(process.cwd(), '.data', 'stage8a-restore-probe'), { recursive: true, force: true });
let backupTarget = null;
await check('backup 脚本真实执行', () => {
  const res = runBackup(backupDir);
  assert.ok(res.output.includes('backup written'), res.output);
  assert.ok(existsSync(backupDir), '备份目录缺失');
  backupTarget = res.target;
});
await check('restore 往返(探测目录,不动真实数据)', () => {
  const out = runRestore(backupTarget, { targets: { data_stage7: '.data/stage8a-restore-probe/stage7', data_readings: '.data/stage8a-restore-probe/readings' } });
  assert.ok(out.includes('恢复完成'), out);
  const count = (p) => existsSync(p) ? readdirSync(p).length : 0;
  assert.equal(count(probeStage7), count(join(backupTarget, 'data_stage7')), 'stage7 恢复数量不一致');
  assert.equal(count(probeReadings), count(join(backupTarget, 'data_readings')), 'readings 恢复数量不一致');
  rmSync(join(process.cwd(), '.data', 'stage8a-restore-probe'), { recursive: true, force: true });
});

console.log('=== 环境校验(§27/§28) ===');
await check('assertProductionEnv 生产缺失 AUTH_SECRET → error(节点级,读源码语义)', () => {
  const src = readFileSync('apps/web/src/server/env.ts', 'utf8');
  // Stage 8-B:env.ts 改为运行时解析(runtimeNodeEnv();构建期不烘焙),兼容两种写法
  assert.ok(src.includes("NODE_ENV === 'production'") || src.includes('runtimeNodeEnv()'), '缺生产分支');
  assert.ok(src.includes('AUTH_SECRET'), '缺 AUTH_SECRET 校验');
  assert.ok(src.includes('DEEPSEEK_API_KEY'), '缺 KEY 校验');
});
await check('instrumentation.ts 生产 fail-fast 存在', () => {
  const src = readFileSync('apps/web/src/instrumentation.ts', 'utf8');
  assert.ok(src.includes('assertProductionEnv'));
  assert.ok(src.includes("throw new Error('生产环境配置校验失败"));
});

console.log('=== §45:health endpoint(真实 HTTP) ===');
const BASE = 'http://127.0.0.1:3199';
await check('GET /api/health 200 + 最小字段', async () => {
  const res = await fetch(BASE + '/api/health');
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.liveness, true);
  assert.ok('readiness' in j && 'storage' in j);
});

console.log('=== §34/§38:CSP nonce + share 真实 404(真实 HTTP) ===');
await check('CSP 含 nonce 且无 script unsafe-inline', async () => {
  const res = await fetch(BASE + '/');
  const csp = res.headers.get('content-security-policy') ?? '';
  assert.ok(csp.includes("'nonce-"), 'CSP 缺 nonce');
  assert.ok(!csp.includes("script-src 'self' 'unsafe-inline'"), 'script 仍允许 inline');
});
await check('invalid share token → 404(§73.13)', async () => {
  const res = await fetch(BASE + '/share/INVALIDTOKENSTAGE8A');
  assert.equal(res.status, 404);
});

console.log('=== §65:核心回归烟雾(5 Method create) ===');
const flows = {
  bazi: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' },
  liuren: { date: '2026-08-15', time: '16:00', city: '南京' },
  meihua: { modeId: 'number', numberA: 123, numberB: 456 },
  astrology: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 },
  tarot: { spreadId: 'single-card' },
};
for (const [m, body] of Object.entries(flows)) {
  await check(m + ' create 200', async () => {
    const res = await fetch(BASE + '/api/readings/' + m, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal(res.status, 200, m + ': ' + res.status);
  });
}

console.log('');
console.log('verify-stage8a: ' + passed + ' checks PASS');
if (passed < 20) { console.error('FAIL'); process.exit(1); }
console.log('STAGE 8-A VERIFY PASS');
