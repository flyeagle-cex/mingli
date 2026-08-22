/**
 * restore-postgres.mjs(Stage 8-B.13)—— 真实 pg_restore + 安全守则。
 * - 校验 manifest.sha256 与 dump 一致后才恢复;
 * - 目标库非空 → 拒绝(§43/§8-B.13),除非 --force 且目标库名含 stage8b/test(§10 显式测试库断言);
 * - 恢复后自动比对 manifest.tableCounts(行数)。
 * 用法:node scripts/restore-postgres.mjs <backup-dir> [--target-url <url>] [--force]
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolvePg, RESTORE_DB_URL, say, assertTrue } from './stage8b/lib.mjs';

const PGRESTORE = join(process.cwd(), 'tools', 'pgdump-tools', 'node_modules', 'pg-dump-restore-nodejs', 'bin', 'win', 'bin', 'pg_restore.exe');

function parseUrl(url) {
  const u = new URL(url);
  return { host: u.hostname, port: u.port || '5432', user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), db: u.pathname.replace(/^\//, '') };
}

async function main() {
  const dir = process.argv[2];
  const targetUrl = process.argv.includes('--target-url') ? process.argv[process.argv.indexOf('--target-url') + 1] : RESTORE_DB_URL;
  const force = process.argv.includes('--force');
  if (!dir || !existsSync(join(dir, 'manifest.json'))) { say('FATAL', '用法:restore-postgres.mjs <backup-dir(含 manifest.json)>'); process.exit(1); }
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const dumpFile = join(dir, manifest.dumpFile);
  if (!existsSync(dumpFile)) { say('FATAL', 'dump 文件缺失:' + manifest.dumpFile); process.exit(1); }
  const buf = readFileSync(dumpFile);
  const sha = createHash('sha256').update(buf).digest('hex');
  if (sha !== manifest.sha256) { say('FATAL', '备份完整性校验失败(sha256 不匹配)'); process.exit(1); }
  say('PASS', '备份完整性校验通过(' + sha.slice(0, 16) + '...)');

  const cfg = parseUrl(targetUrl);
  // 安全断言:目标库名必须显式属于测试/恢复命名空间(§10);--force 也不得绕过库名断言
  // 安全断言(§10):目标必须是显式测试库 —— 库名含 stage8b/test/restore,或专用故障实例(127.0.0.1:55433)的 postgres 库
  const isDedicatedTestInstance = cfg.db === 'postgres' && cfg.host === '127.0.0.1' && cfg.port === '55433';
  assertTrue(isDedicatedTestInstance || /stage8b|test|restore/.test(cfg.db), '目标库必须是显式测试库(§10):' + cfg.db);
  const pg = resolvePg();
  const client = new pg.Client({ connectionString: targetUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  let existingTables = 0;
  try {
    const r = await client.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
    existingTables = r.rows[0].n;
  } finally { await client.end().catch(function () {}); }
  if (existingTables > 0 && !force) {
    say('FATAL', '目标库非空(' + existingTables + ' 表),拒绝恢复(§8-B.13;显式 --force 仅限测试库)');
    process.exit(1);
  }
  if (existingTables > 0 && force) {
    const c2 = new pg.Client({ connectionString: targetUrl });
    await c2.connect();
    await c2.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await c2.end();
    say('WARN', '--force:已清空目标库 public schema(仅测试库允许,§10)');
  }

  const res = spawnSync(PGRESTORE, ['--no-owner', '--no-privileges', '-1', '-h', cfg.host, '-p', String(cfg.port), '-U', cfg.user, '-d', cfg.db, dumpFile], {
    stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true,
    env: { ...process.env, PGPASSWORD: cfg.password },
  });
  if (res.status !== 0) { say('FATAL', 'pg_restore 失败 exit=' + res.status); process.exit(1); }
  say('PASS', 'pg_restore 完成(单事务)');

  // 行数比对
  const c3 = new pg.Client({ connectionString: targetUrl });
  await c3.connect();
  try {
    const r = await c3.query("SELECT relname, n_live_tup::int FROM pg_stat_user_tables ORDER BY relname");
    for (const [t, n] of Object.entries(manifest.tableCounts || {})) {
      const got = r.rows.find(function (x) { return x.relname === t; });
      if (got === undefined || Number(got.n_live_tup) !== Number(n)) say('WARN', '行数差异:' + t + ' expect ' + n + ' got ' + (got ? got.n_live_tup : 'missing'));
      else say('PASS', '行数一致:' + t + '=' + n);
    }
    say('SUMMARY', 'restore 校验完成(详情以 verify-stage8b 全量 hash 比对为准)');
  } finally { await c3.end().catch(function () {}); }
}

main().catch(function (e) { say('FATAL', e.message); process.exit(1); });
