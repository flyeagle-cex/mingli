/**
 * migrate-stage7-to-postgres.mjs(Stage 8-A.3 → Stage 8-B.5 真实执行版)
 * Stage 7 JsonStore → PostgreSQL(typed schema 001_init.sql)。
 * 幂等(§16):ON CONFLICT DO NOTHING;源文件只读不动(§18);
 * 原子性边界(§8-B.6):--execute 全程单事务,任一步失败整体 ROLLBACK;
 * 用法:
 *   node scripts/migrate-stage7-to-postgres.mjs                # dry-run(默认)
 *   node scripts/migrate-stage7-to-postgres.mjs --execute [--database-url <url>] [--source-root <dir>]
 *   node scripts/migrate-stage7-to-postgres.mjs --verify [--database-url <url>] [--source-root <dir>]
 * 仍可被 verify-stage8a.mjs import 调用(runMigrationDryRun)。
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolvePg, TEST_DB_URL, truthHash, say, assertTrue } from './stage8b/lib.mjs';

function resolveDataDir(name, sourceRoot) {
  const candidates = [
    join(sourceRoot, 'apps', 'web', '.data', name),
    join(sourceRoot, '.data', name),
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  return candidates[0];
}

function readStore(dir, name) {
  const d = join(dir, name);
  if (!existsSync(d)) return [];
  return readdirSync(d).filter(function (f) { return f.endsWith('.json'); }).map(function (f) { return JSON.parse(readFileSync(join(d, f), 'utf8')); });
}
function sha256(obj) { return createHash('sha256').update(JSON.stringify(obj)).digest('hex'); }

export function loadSource(sourceRoot) {
  const base = resolveDataDir('stage7', sourceRoot);
  const readingsDir = resolveDataDir('readings', sourceRoot);
  const users = readStore(base, 'users');
  const sessions = readStore(base, 'sessions');
  const meta = readStore(base, 'reading-meta');
  const favorites = readStore(base, 'favorites');
  const shares = readStore(base, 'shares');
  // malformed 文件 = 致命(§43:禁止静默丢数据);不再静默跳过
  const readings = (existsSync(readingsDir) ? readdirSync(readingsDir) : []).filter(function (f) { return f.endsWith('.json'); }).map(function (f) {
    try { return JSON.parse(readFileSync(join(readingsDir, f), 'utf8')); } catch (e) {
      throw new Error('malformed reading 文件: ' + f + ' (' + e.message + ')');
    }
  });
  let feedback = [];
  try {
    feedback = readFileSync(join(base, 'feedback', '_events.jsonl'), 'utf8').trim().split(/\r?\n/).filter(Boolean).map(function (l) { return JSON.parse(l); });
  } catch { /* 无反馈事件 */ }
  return { base, readingsDir, users, sessions, meta, favorites, shares, readings, feedback };
}

export function validateSource(src) {
  const validation = { ok: true, errors: [], warnings: [] };
  const readingIds = new Set(src.readings.map(function (r) { return r.readingId; }));
  let orphanMeta = 0;
  for (const m of src.meta) {
    if (!readingIds.has(m.id)) { validation.warnings.push('meta 无对应 reading(迁移时跳过): ' + m.id); orphanMeta++; }
  }
  for (const f of src.favorites) {
    if (!readingIds.has(f.readingId)) validation.errors.push('favorite 悬空: ' + f.id);
    if (!src.users.some(function (u) { return u.id === f.userId; })) validation.errors.push('favorite 用户缺失: ' + f.userId);
  }
  for (const s of src.shares) {
    if (!readingIds.has(s.readingId)) validation.errors.push('share 悬空: ' + s.id);
  }
  // Stage 8-B.5:feedback 事件引用必须完整(FK feedback.reading_id → readings;§43/§45 悬空=致命;
  // 处置见 MIGRATION_RUNBOOK 的 operator 修复工具,不由迁移脚本静默删除)。
  for (const fb of src.feedback) {
    if (!readingIds.has(fb.readingId)) validation.errors.push('feedback 悬空: ' + fb.id + ' → ' + fb.readingId);
    if (fb.userId && !src.users.some(function (u) { return u.id === fb.userId; })) validation.errors.push('feedback 用户缺失: ' + fb.id);
  }
  if (validation.errors.length > 0) validation.ok = false;
  return { validation, orphanMeta };
}

export function runMigrationDryRun() {
  const src = loadSource(process.cwd());
  const { validation, orphanMeta } = validateSource(src);
  const summary = {
    users: src.users.length, sessions: src.sessions.length, readings: src.readings.length,
    readingMeta: src.meta.length, favorites: src.favorites.length, shares: src.shares.length,
    feedbackLines: src.feedback.length, skippedOrphanMeta: orphanMeta,
  };
  const lines = [
    '=== Stage 7 → PostgreSQL 迁移(dry-run/validate) ===',
    'Summary: ' + JSON.stringify(summary),
    'Validation: ' + (validation.ok ? 'PASS' : 'FAIL(' + validation.errors.length + ' errors)'),
  ].concat(validation.ok ? [] : validation.errors.slice(0, 10).map(function (e) { return '  ✗ ' + e; }))
    .concat(validation.warnings.length ? ['Warnings: ' + validation.warnings.length + ' (孤儿 meta 跳过复制)'] : []);
  const sample = src.readings[0];
  if (sample) lines.push('Sample reading hash: ' + sha256(sample.chart));
  lines.push('PostgreSQL 真实执行:node scripts/migrate-stage7-to-postgres.mjs --execute --database-url <url>(见 docs/stage8b/MIGRATION_RUNBOOK.md)');
  lines.push('源 JsonStore 未做任何修改(§18)。');
  return { summary, validation, output: lines.join('\n') };
}

async function runExecute(sourceRoot, dbUrl) {
  const src = loadSource(sourceRoot);
  const { validation, orphanMeta } = validateSource(src);
  if (!validation.ok) {
    say('FATAL', '源校验失败,拒绝迁移(§43):');
    validation.errors.slice(0, 10).forEach(function (e) { say('FATAL', '  ' + e); });
    process.exit(1);
  }
  const pg = resolvePg();
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  const startedAt = new Date().toISOString();
  let inserted = { users: 0, sessions: 0, readings: 0, meta: 0, favorites: 0, shares: 0, feedback: 0, skippedOrphanMeta: orphanMeta };
  try {
    await client.query('BEGIN');
    // 1) users
    for (const u of src.users) {
      await client.query('INSERT INTO users (id, email, password_hash, salt, role, created_at) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING', [u.id, u.email, u.passwordHash, u.salt, u.role || 'user', u.createdAt]);
    }
    inserted.users = src.users.length;
    // 2) readings(truth 原样:chart/features/warnings/verification JSONB)
    for (const r of src.readings) {
      await client.query('INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, version_audit, interpretation, conversation) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) ON CONFLICT (id) DO NOTHING', [
        r.readingId, r.methodId, r.chartId, r.engineVersion, r.schemaVersion, r.skillVersion, r.knowledgeVersion,
        r.createdAt, r.updatedAt, JSON.stringify(r.normalizedInput), JSON.stringify(r.chart), JSON.stringify(r.features),
        JSON.stringify(r.warnings || []), JSON.stringify(r.verification || {}), r.versionAudit ? JSON.stringify(r.versionAudit) : null,
        r.interpretation ? JSON.stringify(r.interpretation) : null, JSON.stringify(r.conversation || []),
      ]);
    }
    inserted.readings = src.readings.length;
    // 3) reading_meta(孤儿跳过)
    const readingIds = new Set(src.readings.map(function (r) { return r.readingId; }));
    for (const m of src.meta) {
      if (!readingIds.has(m.id)) continue;
      await client.query('INSERT INTO reading_meta (reading_id, owner_user_id, owner_anon_id, method, summary, created_at, status) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (reading_id) DO NOTHING', [m.id, m.ownerUserId, m.ownerAnonId, m.method, m.summary, m.createdAt, m.status || 'created']);
    }
    inserted.meta = src.meta.length - orphanMeta;
    // 4) favorites
    for (const f of src.favorites) {
      await client.query('INSERT INTO favorites (id, user_id, reading_id, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING', [f.id, f.userId, f.readingId, f.createdAt]);
    }
    inserted.favorites = src.favorites.length;
    // 5) shares
    for (const s of src.shares) {
      await client.query('INSERT INTO shares (id, reading_id, user_id, created_at, revoked_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [s.id, s.readingId, s.userId, s.createdAt, s.revokedAt]);
    }
    inserted.shares = src.shares.length;
    // 6) sessions
    for (const s of src.sessions) {
      await client.query('INSERT INTO sessions (id, token_hash, user_id, created_at, expires_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [s.id, s.tokenHash, s.userId, s.createdAt, s.expiresAt]);
    }
    inserted.sessions = src.sessions.length;
    // 7) feedback(JSONL → typed 表)
    for (const fb of src.feedback) {
      await client.query('INSERT INTO feedback (id, reading_id, method, user_id, feedback_type, rating, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING', [fb.id, fb.readingId, fb.method, fb.userId, fb.feedbackType, fb.rating, fb.comment || '', fb.createdAt]);
    }
    inserted.feedback = src.feedback.length;
    await client.query('COMMIT');
    say('PASS', '迁移完成(单事务,原子):startedAt=' + startedAt + ' completedAt=' + new Date().toISOString());
    say('SUMMARY', JSON.stringify(inserted));
    if (orphanMeta > 0) say('WARN', '孤儿 meta 跳过:' + orphanMeta + '(§44 允许的 warning)');
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch {}
    say('FATAL', '迁移失败,已整体回滚:' + e.message);
    process.exit(1);
  } finally {
    await client.end().catch(function () {});
  }
}

async function runVerify(sourceRoot, dbUrl) {
  const src = loadSource(sourceRoot);
  const pg = resolvePg();
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const counts = await client.query('SELECT (SELECT count(*)::int FROM users) u, (SELECT count(*)::int FROM sessions) s, (SELECT count(*)::int FROM readings) r, (SELECT count(*)::int FROM reading_meta) m, (SELECT count(*)::int FROM favorites) f, (SELECT count(*)::int FROM shares) sh, (SELECT count(*)::int FROM feedback) fb');
    const c = counts.rows[0];
    // 目标库可能含迁移后新增的运行时数据(集成测试/冒烟)→ 计数用 >=;源集合必须完整存在且 hash 一致(§8-B.5)
    const srcMetaCount = src.meta.filter(function (m) { return src.readings.some(function (r) { return r.readingId === m.id; }); }).length;
    assertTrue(c.r >= src.readings.length, 'readings 覆盖源集合:' + c.r + ' >= ' + src.readings.length);
    if (c.r > src.readings.length) say('INFO', '目标库含额外运行时 readings:' + (c.r - src.readings.length));
    assertTrue(c.u >= src.users.length, 'users 覆盖源集合:' + c.u + ' >= ' + src.users.length);
    assertTrue(c.s >= src.sessions.length, 'sessions 覆盖源集合');
    assertTrue(c.m >= srcMetaCount, 'reading_meta 覆盖源集合:' + c.m + ' >= ' + srcMetaCount);
    assertTrue(c.f >= src.favorites.length, 'favorites 覆盖源集合');
    assertTrue(c.sh >= src.shares.length, 'shares 覆盖源集合');
    assertTrue(c.fb >= src.feedback.length, 'feedback 覆盖源集合');
    say('PASS', '行数覆盖源集合:' + JSON.stringify(c));
    // 源 users 逐条存在性 + email 一致
    for (const u of src.users) {
      const got = await client.query('SELECT email, role FROM users WHERE id=$1', [u.id]);
      assertTrue(got.rowCount === 1, '源 user 存在:' + u.id);
      assertTrue(String(got.rows[0].email) === u.email, '源 user email 一致:' + u.id);
    }
    say('PASS', '源 users 逐条存在且 email 一致(' + src.users.length + ')');
    // Truth hash 全量比对(§8-B.5:canonical serialization,不降标准)
    let matched = 0, mismatched = 0;
    for (const r of src.readings) {
      const got = await client.query('SELECT chart, created_at FROM readings WHERE id=$1', [r.readingId]);
      assertTrue(got.rowCount === 1, 'reading 存在:' + r.readingId);
      const srcHash = truthHash(r.chart);
      const dstHash = truthHash(got.rows[0].chart);
      if (srcHash === dstHash) matched++; else { mismatched++; say('FAIL', 'truth hash 不一致:' + r.readingId); }
    }
    assertTrue(mismatched === 0, '所有 reading truth hash 一致');
    say('PASS', 'truth hash 全部一致:' + matched + '/' + src.readings.length);
    say('SUMMARY', 'verify 通过');
  } finally {
    await client.end().catch(function () {});
  }
}

// CLI 入口
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const dbUrl = args.includes('--database-url') ? args[args.indexOf('--database-url') + 1] : TEST_DB_URL;
  const sourceRoot = args.includes('--source-root') ? args[args.indexOf('--source-root') + 1] : process.cwd();
  if (args.includes('--execute')) { await runExecute(sourceRoot, dbUrl); }
  else if (args.includes('--verify')) { await runVerify(sourceRoot, dbUrl); }
  else { console.log(runMigrationDryRun().output); }
}
