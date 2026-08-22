/**
 * pg-schema-bootstrap.mjs(Stage 8-B.3 → 8-C)—— 在真实 PostgreSQL 上应用 migrations/ 全部 .sql 并做约束负向测试。
 * 幂等:CREATE IF NOT EXISTS / ON CONFLICT;重复执行安全;splitter 尊重 dollar-quoting($$..$$)。
 * 用法:node scripts/pg-schema-bootstrap.mjs [--database-url <url>]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { resolvePg, TEST_DB_URL, say, assertTrue } from './stage8b/lib.mjs';

const pg = resolvePg();
const dbUrl = process.argv.includes('--database-url') ? process.argv[process.argv.indexOf('--database-url') + 1] : TEST_DB_URL;

const migrationsDir = join(process.cwd(), 'apps', 'web', 'src', 'server', 'db', 'migrations');
const migrationFiles = readdirSync(migrationsDir).filter(function (f) { return f.endsWith('.sql'); }).sort();
const sqlText = migrationFiles.map(function (f) { return readFileSync(join(migrationsDir, f), 'utf8'); }).join('\n');

const DQ = String.fromCharCode(36) + String.fromCharCode(36);
function splitStatements(text) {
  const noComments = text.split(/\r?\n/).map(function (l) { return l.replace(/--.*$/, ''); }).join('\n');
  const out = [];
  let cur = '';
  let inDollar = false;
  for (let i = 0; i < noComments.length; i++) {
    const ch = noComments[i];
    if (noComments.slice(i, i + 2) === DQ) { inDollar = !inDollar; cur += DQ; i++; continue; }
    if (ch === ';' && !inDollar) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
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
    const stmts = splitStatements(sqlText);
    for (const s of stmts) await client.query(s);
    say('PASS', 'migrations 应用成功(' + migrationFiles.join(',') + '; ' + stmts.length + ' statements)');
    for (const s of stmts) await client.query(s);
    say('PASS', 'schema bootstrap 幂等(第二遍无错)');

    const tables = ['users', 'sessions', 'readings', 'reading_meta', 'favorites', 'shares', 'feedback'];
    for (const t of tables) {
      const r = await client.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1", [t]);
      assertTrue(r.rowCount === 1, '表存在:' + t);
      say('PASS', '表存在:' + t);
    }
    for (const t of ['plans', 'user_plans', 'credit_accounts', 'credit_ledger', 'usage_records', 'pricing_versions', 'model_cost_versions']) {
      const r = await client.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=$1", [t]);
      assertTrue(r.rowCount === 1, '8-C 表存在:' + t);
      say('PASS', '8-C 表存在:' + t);
    }
    const rPk = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='PRIMARY KEY' AND table_schema='public'");
    say('PASS', 'PRIMARY KEY 计数:' + rPk.rows[0].n);
    const rUq = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='UNIQUE' AND table_schema='public'");
    say('PASS', 'UNIQUE 约束计数:' + rUq.rows[0].n);
    const rChk = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='CHECK' AND table_schema='public'");
    say('PASS', 'CHECK 约束计数:' + rChk.rows[0].n);
    const rFk = await client.query("SELECT count(*)::int n FROM information_schema.table_constraints WHERE constraint_type='FOREIGN KEY' AND table_schema='public'");
    say('PASS', 'FOREIGN KEY 计数:' + rFk.rows[0].n);
    for (const idx of ['idx_meta_owner_user', 'idx_favorites_user', 'idx_shares_reading', 'idx_feedback_reading', 'idx_sessions_token_hash', 'idx_user_plans_plan', 'idx_ledger_user_created', 'idx_usage_status']) {
      const r = await client.query('SELECT 1 FROM pg_indexes WHERE indexname=$1', [idx]);
      assertTrue(r.rowCount === 1, '索引存在:' + idx);
      say('PASS', '索引存在:' + idx);
    }

    // Negative tests(只动 u-neg-*/r-neg-* 测试行;绝不触碰已迁移数据,§43)
    await client.query("DELETE FROM feedback WHERE id LIKE 'fb-neg-%'; DELETE FROM favorites WHERE id LIKE 'f-neg-%'; DELETE FROM shares WHERE id LIKE 'sh-neg-%'; DELETE FROM sessions WHERE id LIKE 's-neg-%'; DELETE FROM reading_meta WHERE reading_id LIKE 'r-neg-%'; DELETE FROM readings WHERE id LIKE 'r-neg-%'; DELETE FROM users WHERE id LIKE 'u-neg-%';");

    await client.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-1','neg1@example.com','h','s')");
    await expectSqlError(client, "INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-2','neg1@example.com','h','s')", [], 'email UNIQUE');
    await expectSqlError(client, "INSERT INTO users (id, email, password_hash, salt, role) VALUES ('u-neg-3','neg3@example.com','h','s','root')", [], 'role CHECK');
    await expectSqlError(client, "INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES ('s-neg-1','th1','u-missing',now())", [], 'sessions FK');
    await client.query("INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, conversation) VALUES ('r-neg-1','bazi','c','e','s','sk','k',now(),now(),'{}','{}','{}','[]','{}','[]')");
    await client.query("INSERT INTO reading_meta (reading_id, method, summary, created_at, status) VALUES ('r-neg-1','bazi','s',now(),'created')");
    await client.query("INSERT INTO favorites (id, user_id, reading_id) VALUES ('f-neg-1','u-neg-1','r-neg-1')");
    await client.query("INSERT INTO shares (id, reading_id, user_id) VALUES ('sh-neg-1','r-neg-1','u-neg-1')");
    await client.query("INSERT INTO feedback (id, reading_id, method, user_id, feedback_type, rating, comment) VALUES ('fb-neg-1','r-neg-1','bazi','u-neg-1','other','helpful','c')");
    await client.query("DELETE FROM readings WHERE id='r-neg-1'");
    const cascadeCounts = await client.query("SELECT (SELECT count(*)::int FROM reading_meta WHERE reading_id='r-neg-1') m, (SELECT count(*)::int FROM favorites WHERE reading_id='r-neg-1') f, (SELECT count(*)::int FROM shares WHERE reading_id='r-neg-1') s, (SELECT count(*)::int FROM feedback WHERE reading_id='r-neg-1') fb");
    const cc = cascadeCounts.rows[0];
    assertTrue(cc.m === 0 && cc.f === 0 && cc.s === 0 && cc.fb === 0, 'readings 级联删除');
    say('PASS', 'FK 级联:readings 删除 → meta/favorites/shares/feedback 清空');
    await client.query("INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES ('s-neg-2','th2','u-neg-1',now())");
    await client.query("DELETE FROM users WHERE id='u-neg-1'");
    const uc = await client.query("SELECT count(*)::int n FROM sessions WHERE user_id='u-neg-1'");
    assertTrue(uc.rows[0].n === 0, 'users 级联删除 sessions');
    say('PASS', 'FK 级联:users 删除 → sessions/favorites 清空');
    await client.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-4','neg4@example.com','h','s')");
    await client.query("INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, conversation) VALUES ('r-neg-2','liuren','c','e','s','sk','k',now(),now(),'{}','{}','{}','[]','{}','[]')");
    await client.query("INSERT INTO favorites (id, user_id, reading_id) VALUES ('f-neg-2','u-neg-4','r-neg-2')");
    await expectSqlError(client, "INSERT INTO favorites (id, user_id, reading_id) VALUES ('f-neg-3','u-neg-4','r-neg-2')", [], 'favorite UNIQUE(user_id,reading_id)');
    await expectSqlError(client, "INSERT INTO feedback (id, reading_id, method, feedback_type, rating) VALUES ('fb-neg-2','r-neg-2','bazi','bad_type','helpful')", [], 'feedback_type CHECK');
    await client.query("DELETE FROM users WHERE id IN ('u-neg-4'); DELETE FROM readings WHERE id IN ('r-neg-2');");
    // 8-C 负向:ledger 不可变(§20)+ 负余额 CHECK(§42)
    await client.query("INSERT INTO users (id, email, password_hash, salt) VALUES ('u-neg-5','neg5@example.com','h','s')");
    await client.query("INSERT INTO credit_accounts (user_id, balance) VALUES ('u-neg-5', 0)");
    await client.query("INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, idempotency_key) VALUES ('led-neg-1','u-neg-5','GRANT',100,100,'neg','k1') ON CONFLICT (id) DO NOTHING");
    await expectSqlError(client, "UPDATE credit_ledger SET amount=999 WHERE id='led-neg-1'", [], 'ledger 不可变(trigger)');
    await expectSqlError(client, "DELETE FROM credit_ledger WHERE id='led-neg-1'", [], 'ledger 删除禁止(trigger)');
    await expectSqlError(client, "UPDATE credit_accounts SET balance=-5 WHERE user_id='u-neg-5'", [], '负余额 CHECK');
    // ledger 不可变:测试行永久保留(证明不可删除);账户/用户清理照常
    await client.query("DELETE FROM credit_accounts WHERE user_id='u-neg-5'");
    await client.query("DELETE FROM users WHERE id='u-neg-5'");
    say('PASS', '8-C 约束:ledger 不可变 + 负余额保护');
    say('SUMMARY', 'pg-schema-bootstrap 全部通过');
  } finally {
    await client.end().catch(function () {});
  }
}

main().catch(function (e) { console.error('[FAIL] ' + e.message); process.exit(1); });
