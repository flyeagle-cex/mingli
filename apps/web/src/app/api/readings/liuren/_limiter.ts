/** Liuren API rate limiting(Stage 6-E,§29:复用共享 FixedWindowRateLimiter) */
import { FixedWindowRateLimiter, clientRateLimitKey } from '@fate-platform/interpretation-core';
import type { NextRequest } from 'next/server';

const WINDOW_MS = 60_000;
export const createLimiter = new FixedWindowRateLimiter({ limit: 30, windowMs: WINDOW_MS });
export const interpretLimiter = new FixedWindowRateLimiter({ limit: 20, windowMs: WINDOW_MS });
export const chatLimiter = new FixedWindowRateLimiter({ limit: 20, windowMs: WINDOW_MS });

export function checkRateLimit(limiter: FixedWindowRateLimiter, req: NextRequest, route: string): void {
  limiter.consume(clientRateLimitKey(req.headers, route));
}
