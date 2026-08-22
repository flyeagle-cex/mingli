/**
 * Stage 8-B.10:运行时基础设施接线(进程启动时由 instrumentation.register() 调用一次)。
 * - postgres 模式:注入 PostgresSqlDriver + setStorageBackend('postgres');
 * - REDIS_URL 存在:注入 RedisCacheStore/RedisRateLimitStore;
 * - 生产安全:assertProductionEnv/assertProductionInfrastructure 在 register() 先行 fail-fast,
 *   此处绝无"生产静默回退"(§8-B.1/§8-B.10)。
 */
import { getServerEnv, resolveInfraMode } from './env.js';
import { setSqlDriver } from './db/sql-driver.js';
import { PostgresSqlDriver } from './db/postgres-sql-driver.js';
import { setStorageBackend, setCacheStore, setRateLimitStore } from './infra.js';
import { initRedisClient, closeRedisClient } from './redis/redis-client.js';
import { RedisCacheStore } from './redis/redis-cache-store.js';
import { RedisRateLimitStore } from './redis/redis-rate-limit-store.js';

let bootstrapped = false;
let pgDriver: PostgresSqlDriver | null = null;

export function initInfrastructure(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  const env = getServerEnv();
  const mode = resolveInfraMode();
  if (mode === 'postgres') {
    pgDriver = new PostgresSqlDriver();
    setSqlDriver(pgDriver);
    setStorageBackend('postgres');
    console.log(JSON.stringify({ scope: 'infra', event: 'storage_selected', storage: 'postgres' }));
  } else {
    setStorageBackend('filesystem');
    console.log(JSON.stringify({ scope: 'infra', event: 'storage_selected', storage: 'filesystem', note: 'development fallback;production 被 assertProductionInfrastructure 阻止' }));
  }
  const redis = initRedisClient(env.redisUrl);
  if (redis) {
    setCacheStore(new RedisCacheStore());
    setRateLimitStore(new RedisRateLimitStore());
    console.log(JSON.stringify({ scope: 'infra', event: 'redis_selected' }));
  } else {
    console.log(JSON.stringify({ scope: 'infra', event: 'redis_not_configured', note: 'process-local fallback(dev/test);生产被 assertProductionEnv 阻止' }));
  }
}

export async function shutdownInfrastructure(): Promise<void> {
  if (pgDriver) { await pgDriver.close().catch(() => {}); pgDriver = null; }
  await closeRedisClient();
}

/** readiness 探测集合(§8-B.11):{ database: boolean, cache: boolean, cacheConfigured: boolean } */
export async function infraReadiness() {
  const database = pgDriver ? await pgDriver.ping() : false;
  const { redisPing, hasRedisClient } = await import('./redis/redis-client.js');
  const cacheConfigured = hasRedisClient();
  const cache = cacheConfigured ? await redisPing() : false;
  return { database, cache, cacheConfigured };
}
