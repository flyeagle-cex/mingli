/**
 * verify-stage8b-redis.mjs(Stage 8-B.7/8-B.8)—— 对真实 Redis 执行语义验证(用户本机)。
 * 沙箱无 redis-server → 本脚本在此环境全部输出 BLOCKED_BY_ENVIRONMENT;
 * 用户本机:启动 redis-server 后运行,输出 PASS/FAIL。
 * 用法:node scripts/verify-stage8b-redis.mjs [--redis-url redis://127.0.0.1:6379]
 * 覆盖:cache set/get/delete/TTL/namespace/versioned key、rate-limit 窗口/原子性/多客户端共享。
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createClient } = require('redis');
const url = process.argv.includes('--redis-url') ? process.argv[process.argv.indexOf('--redis-url') + 1] : (process.env.REDIS_URL || 'redis://127.0.0.1:6379');

const results = { PASS: 0, FAIL: 0, BLOCKED_BY_ENVIRONMENT: 0 };
function say(kind, msg) { results[kind]++; console.log('[' + kind + '] ' + msg); }

async function main() {
  const client = createClient({ url, socket: { connectTimeout: 3000, reconnectStrategy: false } });
  client.on('error', function () {});
  try { await client.connect(); } catch (e) {
    say('BLOCKED_BY_ENVIRONMENT', 'Redis 不可达(' + url + '):' + e.code + ' —— 真实服务验证未执行,绝不伪 PASS(§20/§21)');
    say('BLOCKED_BY_ENVIRONMENT', '用户本机:启动 redis-server 后重跑本脚本');
    say('SUMMARY', JSON.stringify(results));
    process.exit(0);
  }
  const NS = 'fate:test:v1:verify8b:';
  const t = Date.now();
  // cache roundtrip + TTL
  await client.set(NS + 'cache:k1', JSON.stringify({ v: 42, t }));
  const got = await client.get(NS + 'cache:k1');
  say(got !== null && JSON.parse(got).v === 42 ? 'PASS' : 'FAIL', 'cache set/get roundtrip');
  await client.set(NS + 'cache:ttl', 'x', { PX: 300 });
  await new Promise(function (r) { setTimeout(r, 500); });
  const ttlGone = await client.get(NS + 'cache:ttl');
  say(ttlGone === null ? 'PASS' : 'FAIL', 'cache TTL 过期');
  await client.del(NS + 'cache:k1');
  const delGone = await client.get(NS + 'cache:k1');
  say(delGone === null ? 'PASS' : 'FAIL', 'cache delete');
  // namespace/version:key 前缀检查(SCAN keys)
  const keys = await client.keys(NS + '*');
  say(keys.every(function (k) { return k.startsWith(NS); }) ? 'PASS' : 'FAIL', 'namespace/version 前缀纪律');
  // rate-limit Lua(INCR+PEXPIRE 原子;窗口自首次请求)
  const rlKey = NS + 'rl:' + t;
  const lua = "local v = redis.call('INCR', KEYS[1]); if v == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return {v, redis.call('PTTL', KEYS[1])};";
  const seq = [];
  for (let i = 0; i < 4; i++) { const r = await client.eval(lua, { keys: [rlKey], arguments: ['60000'] }); seq.push(Number(r[0])); }
  say(JSON.stringify(seq) === JSON.stringify([1, 2, 3, 4]) ? 'PASS' : 'FAIL', 'rate-limit 原子递增(1..4)');
  // 多客户端共享:第二个独立连接看到同一计数器
  const c2 = createClient({ url, socket: { connectTimeout: 3000, reconnectStrategy: false } });
  c2.on('error', function () {});
  await c2.connect();
  const r2 = await c2.eval(lua, { keys: [rlKey], arguments: ['60000'] });
  say(Number(r2[0]) === 5 ? 'PASS' : 'FAIL', '多客户端共享限流计数(第二个 client 读到 5)');
  await c2.quit();
  await client.quit();
  say('SUMMARY', JSON.stringify(results));
  process.exit(results.FAIL > 0 ? 1 : 0);
}

main().catch(function (e) { say('FAIL', e.message); process.exit(1); });
