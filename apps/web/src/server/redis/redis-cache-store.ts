/**
 * RedisCacheStore(Stage 8-B.7)—— 实现 CacheStore 契约。
 * - get/set/delete + TTL(PX)+ 版本化 key(冻结的 calculatorCacheKey/evidenceCacheKey 已含版本);
 * - key 哈希化落库(§12);序列化:JSON;
 * - 故障策略(ADR-023):cache ≠ truth —— Redis 不可达 → get 返回 null(miss, fail-open),set 静默丢弃;
 *   命令级超时 REDIS_COMMAND_TIMEOUT_MS。
 */
import type { CacheStore } from '../infra.js';
import { getRedisClient, withCommandTimeout } from './redis-client.js';
import { redisNamespace, hashKeyPart } from './redis-keys.js';
import { getServerEnv } from '../env.js';

export class RedisCacheStore implements CacheStore {
  private keyOf(rawKey: string): string {
    return redisNamespace() + 'cache:' + hashKeyPart(rawKey);
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const c = getRedisClient();
      if (!c || !c.isReady) return null;
      const raw = await withCommandTimeout(c.get(this.keyOf(key)), getServerEnv().redisCommandTimeoutMs, 'cache.get');
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
      return null; // fail-open:缓存丢失不影响真相(§31)
    }
  }

  async set(key: string, value: unknown, ttlMs: number): Promise<void> {
    try {
      const c = getRedisClient();
      if (!c || !c.isReady) return;
      await withCommandTimeout(c.set(this.keyOf(key), JSON.stringify(value), { PX: ttlMs }), getServerEnv().redisCommandTimeoutMs, 'cache.set');
    } catch {
      /* best-effort:写失败=缓存未命中,不回源破坏真相 */
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const c = getRedisClient();
      if (!c || !c.isReady) return;
      await withCommandTimeout(c.del(this.keyOf(key)), getServerEnv().redisCommandTimeoutMs, 'cache.del');
    } catch {
      /* 失效失败 → 下次 set/get 覆盖 */
    }
  }
}
