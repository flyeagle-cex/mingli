/**
 * Stage 7-G/H/I 运营基础:trackEvent(非阻塞)/ requestId / 结构化错误日志 / 缓存 / 限流复用。
 */
import { randomUUID } from 'node:crypto';
import { FixedWindowRateLimiter } from '@fate-platform/interpretation-core';
import { analyticsStore, errorStore, type AnalyticsEvent, type ErrorRecord } from './stores.js';

/** §19/§30:Analytics 与业务解耦;失败绝不阻断业务 */
export function trackEvent(e: Omit<AnalyticsEvent, 'id' | 'createdAt'>): void {
  try {
    void analyticsStore.appendLine?.({ ...e, id: 'evt-' + randomUUID(), createdAt: new Date().toISOString() }).catch(() => {});
  } catch {
    /* non-blocking by design */
  }
}

export function logError(e: Omit<ErrorRecord, 'id' | 'createdAt'>): void {
  try {
    void errorStore.appendLine?.({ ...e, id: 'err-' + randomUUID(), createdAt: new Date().toISOString() }).catch(() => {});
  } catch {
    /* non-blocking */
  }
}

export function newRequestId(): string {
  return 'req-' + randomUUID();
}

/** §20:复用平台 FixedWindowRateLimiter;不同 endpoint 独立实例与限流键 */
export function makeLimiter(limit: number, windowMs: number): FixedWindowRateLimiter {
  return new FixedWindowRateLimiter({ limit, windowMs });
}

export const LOGIN_LIMITER = makeLimiter(10, 60_000);
export const REGISTER_LIMITER = makeLimiter(5, 60_000);
export const FEEDBACK_LIMITER = makeLimiter(10, 60_000);
export const SHARE_LIMITER = makeLimiter(10, 60_000);

/** §21:进程内 TTL 缓存;key 必须含版本(engineVersion/knowledgeVersion) */
const ttlCache = new Map<string, { value: unknown; expiresAt: number }>();

export function cacheGet<T>(key: string): T | null {
  const hit = ttlCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) { ttlCache.delete(key); return null; }
  return hit.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs: number): void {
  ttlCache.set(key, { value, expiresAt: Date.now() + ttlMs });
  if (ttlCache.size > 2000) {
    const now = Date.now();
    for (const [k, v] of ttlCache) if (v.expiresAt < now) ttlCache.delete(k);
  }
}
