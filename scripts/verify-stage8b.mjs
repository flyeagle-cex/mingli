/**
 * verify-stage8b.mjs(Stage 8-B.16)—— 真实服务集成验收。
 * 分类:PASS / FAIL / BLOCKED_BY_ENVIRONMENT / SKIP_NOT_APPLICABLE(§20)。
 * - PG 依赖项:127.0.0.1:5432(main)+ 55433(failure/restore 目标);不可达 → BLOCKED,绝不伪 PASS;
 * - Redis:沙箱无 redis-server → 真实服务项 BLOCKED;适配器故障语义经 HTTP 运行时验证;
 * - HTTP:需要已启动的 Next 服务(见 STAGE8B_SPEC.md 启动命令)。
 * 用法:node scripts/verify-stage8b.mjs [--skip-http] [--base <url>]
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const results = { PASS: 0, FAIL: 0, BLOCKED_BY_ENVIRONMENT: 0, SKIP_NOT_APPLICABLE: 0 };
const details = [];

function record(kind, name) { results[kind]++; details.push(kind + ' | ' + name); say(kind, name); }

function runChild(script, args) {
  const r = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', cwd: process.cwd() });
  return r.status;
}

async function pgAlive() {
  try {
    const pg = resolvePg();
    const c = new pg.Client({ connectionString: TEST_DB_URL, connectionTimeoutMillis: 3000 });
    await c.connect(); await c.end();
    return true;
  } catch { return false; }
}

async function main() {
  const skipHttp = process.argv.includes('--skip-http');
  const base = process.argv.includes('--base') ? process.argv[process.argv.indexOf('--base') + 1] : 'http://127.0.0.1:3199';

  say('INFO', '==== Stage 8-B 验收开始 ====');

  // ---- §PG 真实服务 ----
  if (!(await pgAlive())) {
    record('BLOCKED_BY_ENVIRONMENT', 'PostgreSQL(127.0.0.1:5432)不可达 → 所有 PG 项 BLOCKED(绝不伪 PASS,§20/§21)');
  } else {
    record('PASS', 'PostgreSQL 真实连接(main 5432)');
    const st1 = runChild('scripts/pg-schema-bootstrap.mjs', []);
    record(st1 === 0 ? 'PASS' : 'FAIL', 'schema bootstrap + 约束负向测试(真实执行)');
    const st2 = runChild('scripts/migrate-stage7-to-postgres.mjs', ['--execute']);
    record(st2 === 0 ? 'PASS' : 'FAIL', '真实迁移 --execute(幂等重跑)');
    const st3 = runChild('scripts/migrate-stage7-to-postgres.mjs', ['--verify']);
    record(st3 === 0 ? 'PASS' : 'FAIL', '迁移后 truth hash 全量比对');
    // multi-client:三阶段(独立进程 writer → reader → verify)
    const m1 = runChild('scripts/stage8b-multi-client.mjs', ['writer']);
    const m2 = runChild('scripts/stage8b-multi-client.mjs', ['reader']);
    const m3 = runChild('scripts/stage8b-multi-client.mjs', ['verify']);
    record((m1 === 0 && m2 === 0 && m3 === 0) ? 'PASS' : 'FAIL', '多客户端共享持久化(两个独立进程/连接)');
    // backup
    const b1 = runChild('scripts/backup-postgres.mjs', []);
    record(b1 === 0 ? 'PASS' : 'FAIL', '真实 pg_dump 备份 + manifest(sha256/计数,无凭据)');
    // restore:--force 清空重灌(往返)→ 二次 restore 无 --force 必须拒绝(非空保护)
    let backupDir = null;
    try {
      const m = readFileSync('.backups/pg/.latest.txt', 'utf8').trim();
      backupDir = m;
    } catch { /* fallback:find newest */ }
    if (!backupDir) {
      const ls = spawnSync('cmd', ['/c', 'dir /b /ad /o-d .backups\pg'], { cwd: process.cwd(), encoding: 'utf8' });
      const first = String(ls.stdout || '').split(/\r?\n/).find(function (l) { return l.startsWith('fate-pg-'); });
      backupDir = first ? '.backups/pg/' + first.trim() : null;
    }
    if (backupDir) {
      const r1 = runChild('scripts/restore-postgres.mjs', [backupDir, '--force']);
      record(r1 === 0 ? 'PASS' : 'FAIL', '真实 pg_restore 往返(--force 清空测试库)');
      const r2 = runChild('scripts/restore-postgres.mjs', [backupDir]);
      record(r2 !== 0 ? 'PASS' : 'FAIL', '非空目标拒绝恢复(§8-B.13)');
      const r3 = runChild('scripts/migrate-stage7-to-postgres.mjs', ['--verify', '--database-url', 'postgres://fate:fate@127.0.0.1:55433/postgres']);
      record(r3 === 0 ? 'PASS' : 'FAIL', '恢复库 truth hash 全量比对(817/817)');
    } else {
      record('FAIL', '找不到备份目录(.backups/pg)');
    }
    // failure tests
    const f1 = runChild('scripts/stage8b-failure-tests.mjs', []);
    record(f1 === 0 ? 'PASS' : 'FAIL', '故障注入(DB 不可达/认证/回滚/冲突/悬空/malformed)');
  }

  // ---- Redis ----
  record('BLOCKED_BY_ENVIRONMENT', 'Redis 真实服务(缓存 TTL/分布式限流/多客户端)—— 沙箱无 redis-server;用户本机步骤见 REDIS_INTEGRATION.md');

  // ---- HTTP(生产运行时) ----
  if (skipHttp) {
    record('SKIP_NOT_APPLICABLE', 'HTTP 运行时检查被跳过(--skip-http)');
  } else {
    try {
      const h = await fetch(base + '/api/health');
      const j = await h.json();
      if (h.status === 200 && j.storage === 'postgres' && j.services && j.services.database === 'ok') {
        record('PASS', '/api/health 200 + storage=postgres + database=ok');
      } else {
        record('FAIL', '/api/health 未达预期(status=' + h.status + ' body=' + JSON.stringify(j).slice(0, 200) + ')');
      }
    } catch (e) {
      record('BLOCKED_BY_ENVIRONMENT', 'HTTP 服务不可达(' + base + '):' + e.code);
    }
    // 5 method create smoke(仅当 health 通过)
    if (details.some(function (d) { return d.startsWith('PASS') && d.includes('health'); })) {
      const flows = {
        bazi: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' },
        liuren: { date: '2026-08-15', time: '16:00', city: '南京' },
        meihua: { modeId: 'number', numberA: 123, numberB: 456 },
        astrology: { birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 },
        tarot: { spreadId: 'single-card' },
      };
      let ok = 0;
      for (const m of Object.keys(flows)) {
        try {
          const res = await fetch(base + '/api/readings/' + m, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(flows[m]) });
          if (res.status === 200) ok++; else say('FAIL', m + ' create status=' + res.status);
        } catch (e) { say('FAIL', m + ' create 异常:' + e.code); }
      }
      record(ok === 5 ? 'PASS' : 'FAIL', '5 Method create 烟雾(' + ok + '/5)');
      // reading 持久化在 PG(取最新 bazi reading 验证存在于数据库)
      try {
        const pg = resolvePg();
        const c = new pg.Client({ connectionString: TEST_DB_URL });
        await c.connect();
        const r = await c.query('SELECT count(*)::int n FROM readings WHERE method_id=$1', ['bazi']);
        await c.end();
        record(r.rows[0].n > 0 ? 'PASS' : 'FAIL', 'reading 真实持久化于 PostgreSQL(bazi rows=' + r.rows[0].n + ')');
      } catch (e) { record('FAIL', 'PG 持久化查询失败:' + e.message); }
    }
  }

  // ---- 总结 ----
  say('SUMMARY', JSON.stringify(results));
  say('SUMMARY', details.join('\n'));
  const passed = results.PASS;
  if (results.FAIL > 0) { say('VERDICT', 'FAIL(' + results.FAIL + ' 项失败)'); process.exit(1); }
  say('VERDICT', 'PASS(' + passed + ')/ BLOCKED(' + results.BLOCKED_BY_ENVIRONMENT + ')/ SKIP(' + results.SKIP_NOT_APPLICABLE + ')');
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
