/**
 * Stage 8-A.5,§21-25 + Stage 8-B.7/8-B.8:分布式基础设施抽象
 * - RateLimitStore:生产接 Redis(分布式限流);ProcessLocal 为开发回退;
 * - CacheStore:版本化 key(engineVersion/knowledgeVersion);禁缓存私有数据(§24);
 * - 8-B 修正:接口异步化(Promise)以容纳真实 Redis 客户端(Stage 8-A 同步接口为设计缺口,见 ADR-022);
 * - 注入点:setRateLimitStore/setCacheStore 由 infra-bootstrap 在启动时按环境接线(§8-B.10)。
 */
import { FixedWindowRateLimiter } from '@fate-platform/interpretation-core';

export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): Promise<{ allowed: boolean; remaining: number; resetAt: number }>;
}

/** 进程内实现(单实例;接口不变,生产换 Redis) */
export class ProcessLocalRateLimitStore implements RateLimitStore {
  private limiters = new Map<string, FixedWindowRateLimiter>();
  private limiterFor(limit: number, windowMs: number): FixedWindowRateLimiter {
    const key = limit + ':' + windowMs;
    let l = this.limiters.get(key);
    if (!l) { l = new FixedWindowRateLimiter({ limit, windowMs }); this.limiters.set(key, l); }
    return l;
  }
  async consume(key: string, limit: number, windowMs: number) {
    try {
      const r = this.limiterFor(limit, windowMs).consume(key);
      return { allowed: true, remaining: r.remaining, resetAt: r.resetAt };
    } catch {
      return { allowed: false, remaining: 0, resetAt: 0 };
    }
  }
}

export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlMs: number): Promise<void>;
  /** 失效/删除(可选能力;Redis 实现支持,进程内实现亦支持) */
  delete?(key: string): Promise<void>;
}

/** 进程内 TTL(接口不变,生产可换共享缓存;key 必须含版本,§25) */
class ProcessLocalCacheStore implements CacheStore {
  private map = new Map<string, { value: unknown; expiresAt: number }>();
  async get<T>(key: string): Promise<T | null> {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.expiresAt < Date.now()) { this.map.delete(key); return null; }
    return hit.value as T;
  }
  async set(key: string, value: unknown, ttlMs: number): Promise<void> {
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (this.map.size > 2000) {
      const now = Date.now();
      for (const [k, v] of this.map) if (v.expiresAt < now) this.map.delete(k);
    }
  }
  async delete(key: string): Promise<void> {
    this.map.delete(key);
  }
}

// ---- 可注入单例(§8-B.10:生产由 infra-bootstrap 注入 Redis 实现;默认 ProcessLocal) ----
let activeRateLimitStore: RateLimitStore = new ProcessLocalRateLimitStore();
let activeCacheStore: CacheStore = new ProcessLocalCacheStore();

export function setRateLimitStore(s: RateLimitStore): void { activeRateLimitStore = s; }
export function setCacheStore(s: CacheStore): void { activeCacheStore = s; }

/** 业务调用入口(route 层):固定语义 —— 不抛错,超限/故障 → allowed:false(§8-B.8)。
 * test 环境(NODE_ENV=test):窗口上限 5s + 高流量域(limit≥20:create/interpret/chat)限额 ×10 ——
 * 回归链在共享服务器上密集请求时避免跨脚本窗口叠加误伤;登录(10)/注册(5)/分享(10)/反馈(10)保持原限额
 * (verify-stage7 依赖登录 11 次→429 的断言)。生产/开发行为完全不变(§8-B.16 回归门禁用)。 */
export async function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const env = (await import('./env.js')).runtimeNodeEnv;
  let effectiveLimit = limit;
  let effectiveWindow = windowMs;
  if (env() === 'test') {
    effectiveWindow = Math.min(windowMs, 5000);
    if (limit >= 20) effectiveLimit = limit * 10;
  }
  return activeRateLimitStore.consume(key, effectiveLimit, effectiveWindow);
}
export const cacheStore: CacheStore = {
  get: (k) => activeCacheStore.get(k),
  set: (k, v, ttl) => activeCacheStore.set(k, v, ttl),
  delete: (k) => activeCacheStore.delete?.(k) ?? Promise.resolve(),
};

// ---- 存储后端标记(§8-B.10:stores/_repo 按此选择 FileSystem 或 PostgreSQL) ----
let backend: 'filesystem' | 'postgres' = 'filesystem';
export function setStorageBackend(b: 'filesystem' | 'postgres'): void { backend = b; }
export function getStorageBackend(): 'filesystem' | 'postgres' { return backend; }

/** Calculator/Evidence 缓存 key(§25)—— 冻结格式;Redis 层会对整 key 哈希(§12:key 不落明文隐私数据) */
export function calculatorCacheKey(method: string, normalizedInput: unknown, engineVersion: string): string {
  return 'calc:' + method + ':' + engineVersion + ':' + JSON.stringify(normalizedInput);
}
export function evidenceCacheKey(method: string, featureSet: unknown, knowledgeVersion: string): string {
  return 'evidence:' + method + ':' + knowledgeVersion + ':' + JSON.stringify(featureSet);
}
