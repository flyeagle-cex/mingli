import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { registerUser, createSession } from '@/server/auth';
import { consumeRateLimit } from '@/server/infra';
import { assignDefaultPlan } from '@/server/economy/usage-service';
import { newRequestId } from '@/server/ops';

export const runtime = 'nodejs';

async function bodyOf(req: NextRequest): Promise<Record<string, unknown>> {
  try { return (await req.json()) as Record<string, unknown>; } catch { return {}; }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const rl = await consumeRateLimit('register:' + (req.headers.get('x-forwarded-for') ?? 'local'), 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '注册请求过于频繁,请稍后重试。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  const b = await bodyOf(req);
  const email = typeof b.email === 'string' ? b.email : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const { user, error } = await registerUser(email, password);
  if (!user) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: error ?? '注册失败。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  await assignDefaultPlan(user.id).catch(() => { /* filesystem 模式无经济层 */ });
  await createSession(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email, role: user.role } }, { headers: { 'x-request-id': requestId } });
}
