/**
 * Stage 8-A.5,§21-25:分布式安全的基础设施抽象
 * - RateLimitStore:生产可接 Redis(adapter contract);当前 ProcessLocal 实现;
 * - CacheStore:版本化 key(engineVersion/knowledgeVersion);禁缓存私有数据(§24);
 * 真实 Redis 集成状态:BLOCKED_BY_ENVIRONMENT(见 docs/stage8a/STAGE8A_ARCHITECTURE.md)。
 */
import { FixedWindowRateLimiter } from '@fate-platform/interpretation-core';

export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number; resetAt: number };
}

/** 进程内实现(单实例;接口不变,生产可换 Redis) */
export class ProcessLocalRateLimitStore implements RateLimitStore {
  private limiters = new Map<string, FixedWindowRateLimiter>();
  private limiterFor(limit: number, windowMs: number): FixedWindowRateLimiter {
    const key = limit + ':' + windowMs;
    let l = this.limiters.get(key);
    if (!l) { l = new FixedWindowRateLimiter({ limit, windowMs }); this.limiters.set(key, l); }
    return l;
  }
  consume(key: string, limit: number, windowMs: number) {
    try {
      const r = this.limiterFor(limit, windowMs).consume(key);
      return { allowed: true, remaining: r.remaining, resetAt: r.resetAt };
    } catch {
      return { allowed: false, remaining: 0, resetAt: 0 };
    }
  }
}

export const rateLimitStore: RateLimitStore = new ProcessLocalRateLimitStore();

export interface CacheStore {
  get<T>(key: string): T | null;
  set(key: string, value: unknown, ttlMs: number): void;
}

/** 进程内 TTL(接口不变,生产可换共享缓存;key 必须含版本,§25) */
class ProcessLocalCacheStore implements CacheStore {
  private map = new Map<string, { value: unknown; expiresAt: number }>();
  get<T>(key: string): T | null {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.expiresAt < Date.now()) { this.map.delete(key); return null; }
    return hit.value as T;
  }
  set(key: string, value: unknown, ttlMs: number): void {
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (this.map.size > 2000) {
      const now = Date.now();
      for (const [k, v] of this.map) if (v.expiresAt < now) this.map.delete(k);
    }
  }
}

export const cacheStore: CacheStore = new ProcessLocalCacheStore();

/** Calculator/Evidence 缓存 key(§25) */
export function calculatorCacheKey(method: string, normalizedInput: unknown, engineVersion: string): string {
  return 'calc:' + method + ':' + engineVersion + ':' + JSON.stringify(normalizedInput);
}
export function evidenceCacheKey(method: string, featureSet: unknown, knowledgeVersion: string): string {
  return 'evidence:' + method + ':' + knowledgeVersion + ':' + JSON.stringify(featureSet);
}
