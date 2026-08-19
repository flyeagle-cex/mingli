import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { loginUser, createSession } from '@/server/auth';
import { LOGIN_LIMITER } from '@/server/ops';
import { newRequestId } from '@/server/ops';

export const runtime = 'nodejs';

async function bodyOf(req: NextRequest): Promise<Record<string, unknown>> {
  try { return (await req.json()) as Record<string, unknown>; } catch { return {}; }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  try {
    LOGIN_LIMITER.consume('login:' + (req.headers.get('x-forwarded-for') ?? 'local'));
  } catch {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '登录尝试过于频繁,请稍后重试。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  const b = await bodyOf(req);
  const email = typeof b.email === 'string' ? b.email : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const { user, error } = loginUser(email, password);
  if (!user) {
    return NextResponse.json({ error: { code: 'AUTH_FAILED', message: error ?? '登录失败。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  await createSession(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email, role: user.role } }, { headers: { 'x-request-id': requestId } });
}
