/**
 * RedisRateLimitStore(Stage 8-B.8)—— 实现 RateLimitStore 契约;多实例共享计数。
 * - Lua 原子:INCR + 首次 PEXPIRE(窗口自首次请求起,与 FixedWindowRateLimiter 语义一致);
 * - allowed = count <= limit;remaining = limit - count;resetAt = now + PTTL;
 * - 故障策略(ADR-023):限流为安全敏感 —— Redis 不可达 → fail CLOSED(allowed:false,拒绝),
 *   与 ProcessLocal 实现的错误分支语义一致;绝不无文档 fail-open。
 */
import type { RateLimitStore } from '../infra.js';
import { getRedisClient, withCommandTimeout } from './redis-client.js';
import { redisNamespace, hashKeyPart } from './redis-keys.js';
import { getServerEnv } from '../env.js';

const INCR_LUA = "local v = redis.call('INCR', KEYS[1]); if v == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return {v, redis.call('PTTL', KEYS[1])};";

export class RedisRateLimitStore implements RateLimitStore {
  private keyOf(key: string, limit: number, windowMs: number): string {
    // key 含隐私(ip:route)→哈希;limit/window 属于安全参数可明文(便于多实例一致)
    return redisNamespace() + 'rl:' + hashKeyPart(key) + ':' + limit + ':' + windowMs;
  }

  async consume(key: string, limit: number, windowMs: number) {
    try {
      const c = getRedisClient();
      if (!c || !c.isReady) throw new Error('redis unavailable');
      const env = getServerEnv();
      const res = await withCommandTimeout(
        c.eval(INCR_LUA, { keys: [this.keyOf(key, limit, windowMs)], arguments: [String(windowMs)] }),
        env.redisCommandTimeoutMs,
        'rl.consume',
      );
      const [count, ttl] = res as [number, number];
      const n = Number(count);
      return { allowed: n <= limit, remaining: Math.max(0, limit - n), resetAt: Date.now() + Number(ttl) };
    } catch (err) {
      console.error(JSON.stringify({ scope: 'redis-rate-limit', event: 'fail_closed', code: (err as { code?: string }).code ?? 'redis_error' }));
      return { allowed: false, remaining: 0, resetAt: 0 };
    }
  }
}
