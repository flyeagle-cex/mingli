/**
 * Astrology API rate limiting(Stage 6-C,WP-D,§4)
 * - 进程内固定窗口(生产多实例可替换为 Redis,接口不变);
 * - create/interpret/chat 各自独立窗口,按客户端 IP 分桶;
 * - 超限 → 429 RATE_LIMITED(retryable)。
 */
import { FixedWindowRateLimiter, clientRateLimitKey } from '@fate-platform/interpretation-core';
import type { NextRequest } from 'next/server';

const WINDOW_MS = 60_000;
export const createLimiter = new FixedWindowRateLimiter({ limit: 30, windowMs: WINDOW_MS });
export const interpretLimiter = new FixedWindowRateLimiter({ limit: 20, windowMs: WINDOW_MS });
export const chatLimiter = new FixedWindowRateLimiter({ limit: 20, windowMs: WINDOW_MS });

export function checkRateLimit(limiter: FixedWindowRateLimiter, req: NextRequest, route: string): void {
  limiter.consume(clientRateLimitKey(req.headers, route));
}
