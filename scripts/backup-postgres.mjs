/**
 * backup-postgres.mjs(Stage 8-B.12)—— 真实 pg_dump 备份(custom format)+ secret-free manifest。
 * - 二进制:tools/pgdump-tools/...(npm 内分发的官方 pg_dump.exe;PG 14,兼容 dump PG 16 服务端);
 * - manifest:{createdAt, database(仅库名), schemaVersion, appVersion, dumpFile, sha256, sizeBytes, tableCounts};
 *   绝不记录 credential / 完整 URL(§13);
 * - 用法:node scripts/backup-postgres.mjs [--database-url <url>] [--out <dir>]
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const PGDUMP = join(process.cwd(), 'tools', 'pgdump-tools', 'node_modules', 'pg-dump-restore-nodejs', 'bin', 'win', 'bin', 'pg_dump.exe');
const dbUrl = process.argv.includes('--database-url') ? process.argv[process.argv.indexOf('--database-url') + 1] : TEST_DB_URL;
const outRoot = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : join(process.cwd(), '.backups', 'pg');

function parseUrl(url) {
  const u = new URL(url);
  return { host: u.hostname, port: u.port || '5432', user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), db: u.pathname.replace(/^\//, '') };
}

async function main() {
  if (!existsSync(PGDUMP)) { say('FATAL', 'pg_dump.exe 未找到:' + PGDUMP); process.exit(1); }
  const cfg = parseUrl(dbUrl);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetDir = join(outRoot, 'fate-pg-' + stamp);
  mkdirSync(targetDir, { recursive: true });
  const dumpFile = join(targetDir, 'fate-stage8b-' + stamp + '.dump');
  const pg = resolvePg();
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  let tableCounts = {};
  try {
    const r = await client.query("SELECT relname, n_live_tup::int FROM pg_stat_user_tables ORDER BY relname");
    for (const row of r.rows) tableCounts[row.relname] = row.n_live_tup;
  } finally { await client.end().catch(function () {}); }

  const res = spawnSync(PGDUMP, ['-Fc', '--no-owner', '--no-privileges', '-h', cfg.host, '-p', String(cfg.port), '-U', cfg.user, '-d', cfg.db, '-f', dumpFile], {
    stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true,
    env: { ...process.env, PGPASSWORD: cfg.password },
  });
  if (res.status !== 0 || !existsSync(dumpFile)) { say('FATAL', 'pg_dump 失败 exit=' + res.status); process.exit(1); }
  const buf = readFileSync(dumpFile);
  const sha = createHash('sha256').update(buf).digest('hex');
  const manifest = {
    createdAt: new Date().toISOString(),
    database: cfg.db,
    schemaVersion: '004_payment_operations.sql(v2)',
    appVersion: 'stage8e-payment-operations',
    dumpCommandCategory: 'pg_dump -Fc --no-owner --no-privileges',
    dumpFile: dumpFile.split(/[\\/]/).pop(),
    sha256: sha,
    sizeBytes: buf.length,
    tableCounts,
  };
  writeFileSync(join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  writeFileSync(join(outRoot, '.latest.txt'), targetDir);
  say('PASS', 'backup written:' + targetDir);
  say('SUMMARY', 'size=' + buf.length + ' sha256=' + sha.slice(0, 16) + '... db=' + cfg.db + ' tables=' + Object.keys(tableCounts).length);
}

main().catch(function (e) { say('FATAL', e.message); process.exit(1); });
