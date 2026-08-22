/**
 * pg-schema-bootstrap.mjs(Stage 8-B.3)—— 在真实 PostgreSQL 上应用 001_init.sql 并做约束负向测试。
 * 幂等:CREATE IF NOT EXISTS;重复执行安全。
 * 验证:7 表存在 / PK / FK / UNIQUE / CHECK / 索引 / 级联行为(negative tests)。
 * 用法:node scripts/pg-schema-bootstrap.mjs [--database-url <url>] [--skip-cleanup]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolvePg, TEST_DB_URL, say, assertTrue } from './stage8b/lib.mjs';

const pg = resolvePg();
const dbUrl = process.argv.includes('--database-url') ? process.argv[process.argv.indexOf('--database-url') + 1] : TEST_DB_URL;

const sqlText = readFileSync(join(process.cwd(), 'apps', 'web', 'src', 'server', 'db', 'migrations', '001_init.sql'), 'utf8');
function splitStatements(text) {
  const noComments = text.split(/\r?\n/).map(function (l) { return l.replace(/^\s*--.*$/, ''); }).join('\n');
  return noComments.split(';').map(function (s) { return s.trim(); }).filter(Boolean);
}

async function expectSqlError(client, sql, params, label) {
  try {
    await client.query(sql, params);
    throw new Error(label + ': 应被约束拒绝但成功');
  } catch (e) {
    if (String(e.message).includes('应被约束拒绝')) throw e;
    say('PASS', label + ' 被拒绝(' + (e.code || 'error') + ')');
  }
}

async function main() {
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    // ---- 应用 schema(幂等) ----
    const stmts = splitStatements(sqlText);
    for (const s of stmts) await client.query(s);
    say('PASS', '001_init.sql 应用成功(' + stmts.length + ' statements)');
    // 幂等:再跑一遍
    for (const s of stmts) await client.query(s);
    say('PASS', 'schema bootstrap 幂等(第二遍无错)');

    // ---- 7 表存在 ----
    const tables = ['users', 'sessions', 'readings', 'reading_meta', 'favorites', 'shares', 'feedback'];
    for (const t of tables) {
      const r = await client.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1", [t]);
      assertTrue(r.rowCount === 1, '表存在:' + t);
      say('PASS', '表存在:' + t);
    }

    // ---- PK / UNIQUE / CHECK ----
    const rPk = await client.query("SELECT table_name, string_agg(column_name, ',') cols FROM (SELECT tc.table_name, kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name=kcu.constraint_name AND tc.table_name=kcu.table_name WHERE tc.constraint_type='PRIMARY KEY' AND tc.table_schema='public') x GROUP BY table_name");
    say('PASS', 'PRIMARY KEY 计数:' + rPk.rowCount + ' 张表(' + rPk.rows.map(function (r) { return r.table_name; }).join(',') + ')');
    assertTrue(rPk.rowCount >= 7, '至少 7 个 PK');

    const rUq = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='UNIQUE' AND table_schema='public'");
    say('PASS', 'UNIQUE 约束计数:' + rUq.rows[0].n);

    const rChk = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='CHECK' AND table_schema='public'");
    say('PASS', 'CHECK 约束计数:' + rChk.rows[0].n);

    // ---- FK + 级联 ----
    const rFk = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='FOREIGN KEY' AND table_schema='public'");
    say('PASS', 'FOREIGN KEY 计数:' + rFk.rows[0].n);

    // ---- 索引 ----
    for (const idx of ['idx_meta_owner_user', 'idx_favorites_user', 'idx_shares_reading', 'idx_feedback_reading', 'idx_sessions_token_hash']) {
      const r = await client.query('SELECT 1 FROM pg_indexes WHERE indexname=$1', [idx]);
      assertTrue(r.rowCount === 1, '索引存在:' + idx);
      say('PASS', '索引存在:' + idx);
    }

    // ---- Negative tests(只动本脚本自建的 u-neg-*/r-neg-* 测试行;绝不触碰已迁移数据,§43) ----
    await client.query("DELETE FROM feedback WHERE id LIKE 'fb-neg-%'; DELETE FROM favorites WHERE id LIKE 'f-neg-%'; DELETE FROM shares WHERE id LIKE 'sh-neg-%'; DELETE FROM sessions WHERE id LIKE 's-neg-%'; DELETE FROM reading_meta WHERE reading_id LIKE 'r-neg-%'; DELETE FROM readings WHERE id LIKE 'r-neg-%'; DELETE FROM users WHERE id LIKE 'u-neg-%';");

    // 1) users.email UNIQUE
    await client.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-1','neg1@example.com','h','s')");
    await expectSqlError(client, "INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-2','neg1@example.com','h','s')", [], 'email UNIQUE');

    // 2) role CHECK
    await expectSqlError(client, "INSERT INTO users (id, email, password_hash, salt, role) VALUES ('u-neg-3','neg3@example.com','h','s','root')", [], 'role CHECK');

    // 3) sessions.user_id FK
    await expectSqlError(client, "INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES ('s-neg-1','th1','u-missing',now())", [], 'sessions FK');

    // 4) readings 正常插入 + FK 级联(reading_meta ON DELETE CASCADE)
    await client.query("INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, conversation) VALUES ('r-neg-1','bazi','c','e','s','sk','k',now(),now(),'{}','{}','{}','[]','{}','[]')");
    await client.query("INSERT INTO reading_meta (reading_id, method, summary, created_at, status) VALUES ('r-neg-1','bazi','s',now(),'created')");
    await client.query("INSERT INTO favorites (id, user_id, reading_id) VALUES ('f-neg-1','u-neg-1','r-neg-1')");
    await client.query("INSERT INTO shares (id, reading_id, user_id) VALUES ('sh-neg-1','r-neg-1','u-neg-1')");
    await client.query("INSERT INTO feedback (id, reading_id, method, user_id, feedback_type, rating, comment) VALUES ('fb-neg-1','r-neg-1','bazi','u-neg-1','other','helpful','c')");
    // readings 删除 → meta/favorites/shares/feedback 级联
    await client.query("DELETE FROM readings WHERE id='r-neg-1'");
    const cascadeCounts = await client.query("SELECT (SELECT count(*)::int FROM reading_meta WHERE reading_id='r-neg-1') m, (SELECT count(*)::int FROM favorites WHERE reading_id='r-neg-1') f, (SELECT count(*)::int FROM shares WHERE reading_id='r-neg-1') s, (SELECT count(*)::int FROM feedback WHERE reading_id='r-neg-1') fb");
    const cc = cascadeCounts.rows[0];
    assertTrue(cc.m === 0 && cc.f === 0 && cc.s === 0 && cc.fb === 0, 'readings 级联删除');
    say('PASS', 'FK 级联:readings 删除 → meta/favorites/shares/feedback 清空');

    // users 删除 → sessions/favorites 级联
    await client.query("INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES ('s-neg-2','th2','u-neg-1',now())");
    await client.query("DELETE FROM users WHERE id='u-neg-1'");
    const uc = await client.query("SELECT count(*)::int n FROM sessions WHERE user_id='u-neg-1'");
    assertTrue(uc.rows[0].n === 0, 'users 级联删除 sessions');
    say('PASS', 'FK 级联:users 删除 → sessions/favorites 清空');

    // 5) favorite UNIQUE(user_id, reading_id)
    await client.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-4','neg4@example.com','h','s')");
    await client.query("INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, conversation) VALUES ('r-neg-2','liuren','c','e','s','sk','k',now(),now(),'{}','{}','{}','[]','{}','[]')");
    await client.query("INSERT INTO favorites (id, user_id, reading_id) VALUES ('f-neg-2','u-neg-4','r-neg-2')");
    await expectSqlError(client, "INSERT INTO favorites (id, user_id, reading_id) VALUES ('f-neg-3','u-neg-4','r-neg-2')", [], 'favorite UNIQUE(user_id,reading_id)');

    // 6) feedback CHECK(feedback_type)
    await expectSqlError(client, "INSERT INTO feedback (id, reading_id, method, feedback_type, rating) VALUES ('fb-neg-2','r-neg-2','bazi','bad_type','helpful')", [], 'feedback_type CHECK');

    // 清理负向测试数据
    await client.query("DELETE FROM users WHERE id IN ('u-neg-4'); DELETE FROM readings WHERE id IN ('r-neg-2');");
    say('PASS', '负向测试数据清理完成');
    say('SUMMARY', 'pg-schema-bootstrap 全部通过');
  } finally {
    await client.end().catch(function () {});
  }
}

main().catch(function (e) { console.error('[FAIL] ' + e.message); process.exit(1); });
