/**
 * migrate-stage7-to-postgres.mjs(Stage 8-A.3,§14-18)
 * Stage 7 JsonStore → PostgreSQL(经 SqlDriver;无驱动环境仅 dry-run/validate/hash)。
 * 幂等(§16):ON CONFLICT DO NOTHING;源文件只读不动(§18)。
 * 用法:node scripts/migrate-stage7-to-postgres.mjs [--dry-run|--summary]
 * 亦可被 verify-stage8a.mjs 以 import 方式调用(沙箱禁止子进程管道,§63 说明)。
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// 数据目录解析:服务器以 apps/web 为 cwd 时数据在 apps/web/.data;脚本以仓库根为 cwd
function resolveDataDir(name) {
  const candidates = [join(process.cwd(), 'apps', 'web', '.data', name), join(process.cwd(), '.data', name)];
  for (const c of candidates) if (existsSync(c)) return c;
  return candidates[0];
}
const BASE = resolveDataDir('stage7');
const READINGS = resolveDataDir('readings');

function readStore(name) {
  const dir = join(BASE, name);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
}
function sha256(obj) { return createHash('sha256').update(JSON.stringify(obj)).digest('hex'); }

export function runMigrationDryRun() {
  const users = readStore('users');
  const sessions = readStore('sessions');
  const meta = readStore('reading-meta');
  const favorites = readStore('favorites');
  const shares = readStore('shares');
  const readings = (existsSync(READINGS) ? readdirSync(READINGS) : []).filter((f) => f.endsWith('.json')).map((f) => {
    try { return JSON.parse(readFileSync(join(READINGS, f), 'utf8')); } catch { return null; }
  }).filter(Boolean);

  const summary = {
    users: users.length,
    sessions: sessions.length,
    readings: readings.length,
    readingMeta: meta.length,
    favorites: favorites.length,
    shares: shares.length,
    feedbackLines: 0,
  };
  try { summary.feedbackLines = readFileSync(join(BASE, 'feedback', '_events.jsonl'), 'utf8').trim().split(/\r?\n/).filter(Boolean).length; } catch { /* none */ }

  // validation(§17):引用完整性。孤儿 meta 行=跳过复制并记 warning(FK 不允许插入);
  // favorites/shares 悬空=致命错误(会破坏引用完整性)。
  const validation = { ok: true, errors: [], warnings: [] };
  const readingIds = new Set(readings.map((r) => r.readingId));
  let orphanMeta = 0;
  for (const m of meta) {
    if (!readingIds.has(m.id)) { validation.warnings.push('meta 无对应 reading(迁移时跳过): ' + m.id); orphanMeta++; }
  }
  summary.skippedOrphanMeta = orphanMeta;
  for (const f of favorites) {
    if (!readingIds.has(f.readingId)) validation.errors.push('favorite 悬空: ' + f.id);
    if (!users.some((u) => u.id === f.userId)) validation.errors.push('favorite 用户缺失: ' + f.userId);
  }
  for (const s of shares) {
    if (!readingIds.has(s.readingId)) validation.errors.push('share 悬空: ' + s.id);
  }
  if (validation.errors.length > 0) validation.ok = false;

  const lines = [
    '=== Stage 7 → PostgreSQL 迁移(dry-run/validate) ===',
    'Summary: ' + JSON.stringify(summary),
    'Validation: ' + (validation.ok ? 'PASS' : 'FAIL(' + validation.errors.length + ' errors)'),
    ...(validation.ok ? [] : validation.errors.slice(0, 10).map((e) => '  ✗ ' + e)),
    ...(validation.warnings.length ? ['Warnings: ' + validation.warnings.length + ' (孤儿 meta 跳过复制)'] : []),
  ];
  // snapshot hash 样本(§17:迁移后必须一致)
  const sample = readings[0];
  if (sample) lines.push('Sample reading hash: ' + sha256(sample.chart));
  lines.push('PostgreSQL 真实执行:需要 DATABASE_URL + pg 驱动(本环境 BLOCKED_BY_ENVIRONMENT;见 docs/stage8a/STAGE8A_MIGRATION.md)');
  lines.push('源 JsonStore 未做任何修改(§18)。');
  return { summary, validation, output: lines.join('\n') };
}

// CLI 入口(仅直接运行时执行;被 import 时不执行)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(runMigrationDryRun().output);
}
