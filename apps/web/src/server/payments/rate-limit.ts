/**
 * Stage 8-E 支付限流(§26)—— DB-backed 固定窗口(payment_rate_limits 表,PG 为共享真相)。
 * 能力边界(如实):单 PG 集群内多进程安全;不具备 Redis 级分布式/自动过期语义;
 * Redis 可用时应替换为 RedisRateLimitStore(见 PAYMENT_OBSERVABILITY.md;Redis 环境 BLOCKED)。
 * 语义与 infra.RateLimitStore 一致:不抛错,超限/故障 → allowed:false(fail closed)。
 */
import { createHash } from 'node:crypto';
import { getSqlDriver } from '../db/sql-driver.js';
import { paymentLog } from './log.js';

export interface RateLimitResult { allowed: boolean; remaining: number; resetAt: number; }

function hashKey(key: string): string {
  // key 可能含 ip/email 等隐私 → 哈希(与 redis-rate-limit-store 同策略)
  return createHash('sha256').update(key).digest('hex').slice(0, 32);
}

/** DB-backed 消费一次(固定窗口,窗口起点 = floor(now/windowMs)) */
export async function consumePaymentRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const bucket = 'rl:' + hashKey(key) + ':' + limit + ':' + windowMs;
  try {
    const rows = await getSqlDriver().query(
      'INSERT INTO payment_rate_limits (bucket, window_start, count) VALUES ($1,$2,1) ON CONFLICT (bucket, window_start) DO UPDATE SET count = payment_rate_limits.count + 1 RETURNING count::int AS count',
      [bucket, windowStart],
    );
    const count = Number((rows[0] as Record<string, unknown>).count);
    const allowed = count <= limit;
    // 低频清理过期窗口(不阻塞正确性)
    if (count % 100 === 0) {
      void getSqlDriver().query('DELETE FROM payment_rate_limits WHERE window_start < $1', [Date.now() - 24 * 3600 * 1000]).catch(() => {});
    }
    return { allowed, remaining: Math.max(0, limit - count), resetAt: windowStart + windowMs };
  } catch (e) {
    paymentLog('payment_rate_limit_error', { error: (e as Error).message });
    return { allowed: false, remaining: 0, resetAt: 0 }; // fail closed(§26)
  }
}

/** test 环境缩放(与 infra.consumeRateLimit 一致,§8-B.16):窗口上限 5s,高流量域限额 ×10 */
export async function consumePaymentRateLimitTestScaled(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const { runtimeNodeEnv } = await import('../env.js');
  let effLimit = limit;
  let effWindow = windowMs;
  if (runtimeNodeEnv() === 'test') {
    effWindow = Math.min(windowMs, 5000);
    if (limit >= 20) effLimit = limit * 10;
  }
  return consumePaymentRateLimit(key, effLimit, effWindow);
}
