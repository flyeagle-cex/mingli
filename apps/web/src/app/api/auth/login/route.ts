import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { loginUser, createSession } from '@/server/auth';
import { consumeRateLimit } from '@/server/infra';
import { newRequestId } from '@/server/ops';

export const runtime = 'nodejs';

async function bodyOf(req: NextRequest): Promise<Record<string, unknown>> {
  try { return (await req.json()) as Record<string, unknown>; } catch { return {}; }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  // Stage 8-B.8:限流经共享 RateLimitStore(开发=进程内;生产=Redis 分布式;限制/窗口不变)
  const rl = await consumeRateLimit('login:' + (req.headers.get('x-forwarded-for') ?? 'local'), 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '登录尝试过于频繁,请稍后重试。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  const b = await bodyOf(req);
  const email = typeof b.email === 'string' ? b.email : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const { user, error } = await loginUser(email, password);
  if (!user) {
    return NextResponse.json({ error: { code: 'AUTH_FAILED', message: error ?? '登录失败。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  await createSession(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email, role: user.role } }, { headers: { 'x-request-id': requestId } });
}
