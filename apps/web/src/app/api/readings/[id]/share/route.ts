/**
 * POST/DELETE /api/readings/[id]/share(Stage 7-E,§15-16)
 * - Private by default;显式创建 share token(crypto random,不可枚举);
 * - revoke 后公开页立即失效;share 不暴露 userId/email/prompt。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { currentUser } from '@/server/auth';
import { shareStore, readingMetaStore, type Share } from '@/server/stores';
import { newRequestId, trackEvent } from '@/server/ops';
import { consumeRateLimit } from '@/server/infra';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const requestId = newRequestId();
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录后再分享。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const meta = await readingMetaStore.get(id);
  if (!meta || meta.ownerUserId !== user.id) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '无权分享该记录。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumeRateLimit('share:' + user.id, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '分享操作过于频繁,请稍后重试。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  // 已有未撤销 share → 复用
  const existing = (await shareStore.list()).find((s) => s.readingId === id && s.userId === user.id && !s.revokedAt);
  if (existing) {
    return NextResponse.json({ token: existing.id, url: '/share/' + existing.id }, { headers: { 'x-request-id': requestId } });
  }
  const token = randomBytes(32).toString('base64url');
  const share: Share = { id: token, readingId: id, userId: user.id, createdAt: new Date().toISOString(), revokedAt: null };
  await shareStore.create(share);
  trackEvent({ event: 'share_created', method: meta.method, userId: user.id, anonId: null });
  return NextResponse.json({ token, url: '/share/' + token }, { headers: { 'x-request-id': requestId } });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const requestId = newRequestId();
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const share = (await shareStore.list()).find((s) => s.readingId === id && s.userId === user.id && !s.revokedAt);
  if (!share) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: '分享链接不存在或已撤销。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  await shareStore.update({ ...share, revokedAt: new Date().toISOString() });
  return NextResponse.json({ ok: true }, { headers: { 'x-request-id': requestId } });
}
