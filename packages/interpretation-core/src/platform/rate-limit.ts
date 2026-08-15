/**
 * Platform Rate Limiting(Stage 6-C,WP-D,§4)
 * - 最小可用机制:进程内固定窗口计数器(生产可替换为 Redis/分布式,见 Warnings);
 * - 同一 key(如 ip:route)在 windowMs 内超过 limit 次 → RATE_LIMITED(429,retryable);
 * - 不依赖具体 server 框架;consume(key) 由 route/服务层调用。
 */
import { PlatformErrorImpl } from './errors.js';

export interface RateLimiterOptions {
  /** 窗口内允许的最大请求数 */
  limit: number;
  /** 窗口毫秒数 */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * 固定窗口限流器(进程内;key → {count, resetAt})。
 * 生产多实例场景应替换为共享存储(Redis),接口保持不变。
 */
export class FixedWindowRateLimiter {
  private buckets = new Map<string, { count: number; resetAt: number }>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(opts: RateLimiterOptions) {
    this.limit = opts.limit;
    this.windowMs = opts.windowMs;
  }

  /** 尝试消费一次;超限抛 RATE_LIMITED;未超限返回剩余配额 */
  consume(key: string): RateLimitResult {
    const now = Date.now();
    let b = this.buckets.get(key);
    if (!b || now >= b.resetAt) {
      b = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(key, b);
    }
    b.count++;
    if (b.count > this.limit) {
      throw new PlatformErrorImpl({
        code: 'RATE_LIMITED',
        message: '请求过于频繁,请稍后重试。',
        status: 429,
        retryable: true,
        details: { limit: this.limit, windowMs: this.windowMs, resetAt: b.resetAt, retryAfterMs: b.resetAt - now },
      });
    }
    return { allowed: true, remaining: this.limit - b.count, resetAt: b.resetAt };
  }

  /** 检查是否已超限(不消费);测试/健康检查用 */
  peek(key: string): boolean {
    const now = Date.now();
    const b = this.buckets.get(key);
    return !!b && now < b.resetAt && b.count > this.limit;
  }

  /** 测试辅助:清空 */
  reset(): void {
    this.buckets.clear();
  }

  /** 惰性清理过期 bucket(防内存膨胀;可周期调用) */
  sweep(now = Date.now()): void {
    for (const [k, b] of this.buckets) {
      if (now >= b.resetAt) this.buckets.delete(k);
    }
  }
}

/** 从请求对象提取限流 key(IP 优先;fallback 到 local) */
export function clientRateLimitKey(headers: { get(name: string): string | null }, route: string): string {
  const fwd = headers.get('x-forwarded-for');
  const ip = (fwd ? fwd.split(',')[0].trim() : headers.get('x-real-ip')) || 'local';
  return ip + ':' + route;
}
