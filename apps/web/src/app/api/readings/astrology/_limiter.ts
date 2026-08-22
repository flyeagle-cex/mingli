/** astrology API rate limiting(Stage 6-D/6-E §18:复用共享限流;Stage 8-B.8:经共享 RateLimitStore —— limits/windows/identity 不变) */
import { clientRateLimitKey } from '@fate-platform/interpretation-core';
import type { NextRequest } from 'next/server';
import { consumeRateLimit } from '@/server/infra';

const WINDOW_MS = 60_000;
export const createLimiter = { limit: 30, windowMs: WINDOW_MS };
export const interpretLimiter = { limit: 20, windowMs: WINDOW_MS };
export const chatLimiter = { limit: 20, windowMs: WINDOW_MS };

/** 返回是否放行;超限/限流后端故障 → false(fail closed,ADR-023) */
export async function checkRateLimit(limiter: { limit: number; windowMs: number }, req: NextRequest, route: string): Promise<boolean> {
  const r = await consumeRateLimit(clientRateLimitKey(req.headers, route), limiter.limit, limiter.windowMs);
  return r.allowed;
}
