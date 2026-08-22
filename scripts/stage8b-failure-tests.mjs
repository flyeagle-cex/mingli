/**
 * stage8b-failure-tests.mjs(Stage 8-B.6/8-B.14)—— 主动制造失败并验证行为。
 * 覆盖:DB 不可达 / 认证失败 / 事务中途失败整体回滚 / duplicate 冲突 / 无效 FK /
 *        迁移:malformed source 记录、悬空引用(致命+回滚)、部分已迁移状态(幂等)。
 * 只对测试库操作;迁移故障用例使用源数据 COPY(真实源只读)。
 * 用法:node scripts/stage8b-failure-tests.mjs
 */
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolvePg, TEST_DB_URL, say, assertTrue, truthHash } from './stage8b/lib.mjs';

const pg = resolvePg();

async function expectError(label, fn, codes) {
  try { await fn(); throw new Error(label + ': 预期失败但成功'); }
  catch (e) {
    if (String(e.message).includes('预期失败')) throw e;
    if (codes && !codes.includes(e.code)) throw new Error(label + ': 错误码不符 got ' + e.code + ' msg ' + e.message);
    say('PASS', label + '(code=' + e.code + ')');
  }
}

async function main() {
  // ---- 1. DB 不可达(§8-B.14) ----
  await expectError('DB 不可达:连接拒绝并暴露错误(不静默降级)', async () => {
    const c = new pg.Client({ connectionString: 'postgres://fate:fate@127.0.0.1:6543/none', connectionTimeoutMillis: 1500 });
    await c.connect();
  }, ['ECONNREFUSED', 'ETIMEDOUT']);

  // ---- 2. 认证失败 ----
  await expectError('认证失败:错误密码被拒(28P01)', async () => {
    const c = new pg.Client({ connectionString: TEST_DB_URL.replace(':fate@', ':wrong@'), connectionTimeoutMillis: 3000 });
    await c.connect();
  }, ['28P01']);

  // ---- 3. 事务中途失败 → 整体回滚 ----
  const c1 = new pg.Client({ connectionString: TEST_DB_URL });
  await c1.connect();
  try {
    const before = await c1.query('SELECT count(*)::int n FROM readings');
    const n0 = before.rows[0].n;
    await c1.query('BEGIN');
    await c1.query("INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, conversation) VALUES ('ftx-1','bazi','c','e','s','sk','k',now(),now(),'{}','{}','{}','[]','{}','[]')");
    // 第二语句故意违反 FK → 事务失败
    await expectError('事务中途 FK 失败', async () => {
      await c1.query("INSERT INTO favorites (id, user_id, reading_id) VALUES ('ftx-f1','u-missing','ftx-1')");
    }, ['23503']);
    await c1.query('ROLLBACK');
    const after = await c1.query("SELECT count(*)::int n FROM readings WHERE id='ftx-1'");
    assertTrue(after.rows[0].n === 0, 'rollback 后无残留行');
    say('PASS', '事务中途失败 → 整体回滚(无部分写入)');
    const c2 = await c1.query('SELECT count(*)::int n FROM readings');
    assertTrue(c2.rows[0].n === n0, 'readings 总数不变');
  } finally { await c1.end().catch(function () {}); }

  // ---- 4. duplicate 冲突 ----
  await expectError('duplicate email 冲突(23505)', async () => {
    const c = new pg.Client({ connectionString: TEST_DB_URL });
    await c.connect();
    try {
      await c.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('ftx-u1','ftx-dup@example.com','h','s')");
      await c.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('ftx-u2','ftx-dup@example.com','h','s')");
    } finally { await c.query("DELETE FROM users WHERE id IN ('ftx-u1','ftx-u2')"); await c.end(); }
  }, ['23505']);

  // ---- 5. 无效 FK ----
  await expectError('无效 FK(23503)', async () => {
    const c = new pg.Client({ connectionString: TEST_DB_URL });
    await c.connect();
    try { await c.query("INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES ('ftx-s1','th','u-missing',now())"); }
    finally { await c.end(); }
  }, ['23503']);

  // ---- 6. 迁移故障:malformed source(源 COPY,真实源不动) ----
  const srcCopy = join(process.cwd(), '.data', 'stage8b-failure-source');
  rmSync(srcCopy, { recursive: true, force: true });
  mkdirSync(join(srcCopy, 'apps', 'web', '.data', 'readings'), { recursive: true });
  mkdirSync(join(srcCopy, 'apps', 'web', '.data', 'stage7', 'reading-meta'), { recursive: true });
  mkdirSync(join(srcCopy, 'apps', 'web', '.data', 'stage7', 'users'), { recursive: true });
  // malformed reading:JSON 结构破坏
  writeFileSync(join(srcCopy, 'apps', 'web', '.data', 'readings', 'reading-poison.json'), '{ not valid json !!!');
  writeFileSync(join(srcCopy, 'apps', 'web', '.data', 'stage7', 'reading-meta', 'reading-poison.json'), JSON.stringify({ id: 'reading-poison', method: 'bazi', summary: 'poison', createdAt: new Date().toISOString(), status: 'created' }));
  const r1 = spawnSync(process.execPath, ['scripts/migrate-stage7-to-postgres.mjs', '--execute', '--source-root', srcCopy, '--database-url', TEST_DB_URL], { stdio: ['ignore', 'ignore', 'inherit'], cwd: process.cwd() });
  assertTrue(r1.status !== 0, 'malformed source → 迁移失败(非零退出)');
  say('PASS', 'malformed source:迁移失败且真实源未动(status=' + r1.status + ')');

  // ---- 7. 迁移故障:悬空 favorite → 致命 ----
  const src2 = join(process.cwd(), '.data', 'stage8b-failure-source2');
  rmSync(src2, { recursive: true, force: true });
  mkdirSync(join(src2, 'apps', 'web', '.data', 'stage7', 'favorites'), { recursive: true });
  mkdirSync(join(src2, 'apps', 'web', '.data', 'stage7', 'users'), { recursive: true });
  writeFileSync(join(src2, 'apps', 'web', '.data', 'stage7', 'favorites', 'f1.json'), JSON.stringify({ id: 'f1', userId: 'u-missing', readingId: 'r-missing', createdAt: new Date().toISOString() }));
  const r2 = spawnSync(process.execPath, ['scripts/migrate-stage7-to-postgres.mjs', '--execute', '--source-root', src2, '--database-url', TEST_DB_URL], { stdio: ['ignore', 'ignore', 'inherit'], cwd: process.cwd() });
  assertTrue(r2.status !== 0, '悬空 favorite → 致命(非零退出)');
  say('PASS', '悬空 favorite:迁移拒绝(status=' + r2.status + ')');

  // ---- 8. 部分已迁移状态(幂等重跑已由 8-B.5 覆盖;此处断言无孤儿行) ----
  const c3 = new pg.Client({ connectionString: TEST_DB_URL });
  await c3.connect();
  try {
    const orphans = await c3.query("SELECT count(*)::int n FROM reading_meta WHERE NOT EXISTS (SELECT 1 FROM readings WHERE readings.id = reading_meta.reading_id)");
    assertTrue(orphans.rows[0].n === 0, '无孤儿 meta(迁移后)');
    say('PASS', '迁移后无孤儿引用(readings/reading_meta 完整性)');
  } finally { await c3.end().catch(function () {}); }

  // ---- 9. Redis 不可达:适配器故障语义由 HTTP 运行时 smoke 覆盖(§8-B.15);此处提示 ----
  say('BLOCKED_BY_ENVIRONMENT', 'Redis 真实服务不可达(沙箱无 redis-server);适配器 fail-open/fail-closed 语义在 HTTP smoke 中验证');

  rmSync(srcCopy, { recursive: true, force: true });
  rmSync(src2, { recursive: true, force: true });
  say('SUMMARY', 'failure tests 完成');
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
