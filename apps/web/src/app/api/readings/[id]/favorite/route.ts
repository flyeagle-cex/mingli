/**
 * POST /api/readings/[id]/favorite(Stage 7-E,§14)—— toggle;仅本人;Favorite 只存引用(单一 truth)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { currentUser } from '@/server/auth';
import { favoriteStore, readingMetaStore, type Favorite } from '@/server/stores';
import { newRequestId, trackEvent } from '@/server/ops';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const requestId = newRequestId();
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录后再收藏。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const meta = await readingMetaStore.get(id);
  if (!meta || meta.ownerUserId !== user.id) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '无权操作该记录。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const existing = (await favoriteStore.list()).find((f) => f.userId === user.id && f.readingId === id);
  if (existing) {
    await favoriteStore.delete(existing.id);
    trackEvent({ event: 'favorite_removed', method: meta.method, userId: user.id, anonId: null });
    return NextResponse.json({ favorite: false }, { headers: { 'x-request-id': requestId } });
  }
  const fav: Favorite = { id: user.id + ':' + id, userId: user.id, readingId: id, createdAt: new Date().toISOString() };
  await favoriteStore.create(fav);
  trackEvent({ event: 'favorite_added', method: meta.method, userId: user.id, anonId: null });
  return NextResponse.json({ favorite: true }, { headers: { 'x-request-id': requestId } });
}
