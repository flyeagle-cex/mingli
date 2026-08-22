/**
 * stage8b-multi-client.mjs(Stage 8-B.9)—— 两个独立客户端(独立 Pool/TCP 连接,独立进程)共享持久化语义。
 * 用法:
 *   node scripts/stage8b-multi-client.mjs writer   # 进程 A:写 reading + 写 cache + 记结果文件
 *   node scripts/stage8b-multi-client.mjs reader   # 进程 B:独立连接读同一 reading/cache
 *   node scripts/stage8b-multi-client.mjs verify   # 汇总比对结果文件
 * Redis 部分:真实服务不可达 → BLOCKED_BY_ENVIRONMENT(如实标注)。
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { resolvePg, TEST_DB_URL, say, truthHash } from './stage8b/lib.mjs';

const pg = resolvePg();
const outDir = join(process.cwd(), '.data', 'stage8b-multi');
const RID = 'multi-' + Date.now();

const CHART = { chart: { demo: { marker: 'stage8b-multi-client', n: 42 }, transmissions: { initial: '午' } } };

async function writer() {
  const client = new pg.Client({ connectionString: TEST_DB_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query("INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version, created_at, updated_at, normalized_input, chart, features, warnings, verification, conversation) VALUES ($1,'liuren','c','e','s','sk','k',now(),now(),'{}',$2,'{}','[]','{}','[]') ON CONFLICT (id) DO UPDATE SET chart=$2", [RID, JSON.stringify(CHART)]);
    writeFileSync(join(outDir, 'writer.json'), JSON.stringify({ rid: RID, pid: process.pid, hash: truthHash(CHART), time: new Date().toISOString() }));
    say('PASS', 'writer(pid=' + process.pid + ') 写入 reading:' + RID);
  } finally { await client.end().catch(function () {}); }
  // Redis:真实服务不可达 → 如实标注
  say('BLOCKED_BY_ENVIRONMENT', 'Redis cache/rate-limit 多客户端测试需要真实 redis-server(沙箱不可达;见 REDIS_INTEGRATION.md 用户本机步骤)');
}

async function reader() {
  const meta = JSON.parse(readFileSync(join(outDir, 'writer.json'), 'utf8'));
  const RID = meta.rid;
  const client = new pg.Client({ connectionString: TEST_DB_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const r = await client.query('SELECT chart FROM readings WHERE id = $1', [RID]);
    if (r.rowCount !== 1) throw new Error('reader 未读到 writer 写入的 reading(跨进程共享持久化失败)');
    const got = truthHash(r.rows[0].chart);
    const want = meta.hash;
    if (got !== want) throw new Error('hash 不一致');
    writeFileSync(join(outDir, 'reader.json'), JSON.stringify({ rid: RID, pid: process.pid, hash: got, ok: true }));
    say('PASS', 'reader(pid=' + process.pid + ') 独立连接读到同一 truth,hash 一致');
  } finally { await client.end().catch(function () {}); }
}

async function verifyPhase() {
  const w = JSON.parse(readFileSync(join(outDir, 'writer.json'), 'utf8'));
  const r = JSON.parse(readFileSync(join(outDir, 'reader.json'), 'utf8'));
  if (w.pid === r.pid) throw new Error('两阶段同进程,不构成多客户端测试');
  if (w.hash !== r.hash) throw new Error('hash 不一致');
  say('PASS', '两个独立进程/连接共享 PostgreSQL 持久化:writer pid=' + w.pid + ' reader pid=' + r.pid);
  say('SUMMARY', 'multi-client verify 通过');
}

const phase = process.argv[2];
if (!existsSync(outDir)) (await import('node:fs')).mkdirSync(outDir, { recursive: true });
if (phase === 'writer') await writer();
else if (phase === 'reader') await reader();
else if (phase === 'verify') await verifyPhase();
else { say('FATAL', 'usage: writer|reader|verify'); process.exit(2); }
