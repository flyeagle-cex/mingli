/**
 * stage8b-lib(Stage 8-B) 集成测试共享库
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);

export function resolvePg() {
  const candidates = [
    join(process.cwd(), 'node_modules', 'pg'),
    join(process.cwd(), 'apps', 'web', 'node_modules', 'pg'),
    join(process.cwd(), 'tools', 'embedded-pg', 'node_modules', 'pg'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return require(p);
  }
  throw new Error('pg driver not found');
}

export const TEST_DB_URL = process.env.STAGE8B_DATABASE_URL || 'postgres://fate:fate@127.0.0.1:5432/postgres';
export const RESTORE_DB_URL = process.env.STAGE8B_RESTORE_URL || 'postgres://fate:fate@127.0.0.1:55433/postgres';
export const ADMIN_DB_URL = process.env.STAGE8B_ADMIN_URL || 'postgres://fate:fate@127.0.0.1:5432/postgres';

export function sha256hex(s) { return createHash('sha256').update(s).digest('hex'); }

/** canonical JSON:递归键排序;JSONB 往返后 hash 仍一致(§8-B.5) */
export function canonicalize(value) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
    return value;
  }
  if (Array.isArray(value)) return value.map(function (v) { return canonicalize(v); });
  const out = {};
  const keys = Object.keys(value).sort();
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    out[k] = canonicalize(value[k]);
  }
  return out;
}
export function truthHash(value) { return sha256hex(JSON.stringify(canonicalize(value))); }

/** 输出行带前缀,便于 verify 分类统计 */
export function say(level, msg) {
  console.log('[' + level + '] ' + msg);
}

export function assertTrue(cond, label) {
  if (!cond) throw new Error('assert failed: ' + label);
}

export async function withClient(url, fn) {
  const pg = resolvePg();
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  await client.connect();
  try { return await fn(client); } finally { await client.end().catch(function () {}); }
}
