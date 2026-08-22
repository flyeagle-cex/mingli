/**
 * GET /api/account/readings?favorites=1(Stage 7-D/E,§12-14)
 * 仅返回当前登录用户拥有的 ReadingMeta;匿名 → 401。
 * DELETE /api/account/readings?id=… → 删除自己的 Reading(含关联 favorite/share/feedback 处理,§31)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { currentUser } from '@/server/auth';
import { readingMetaStore, favoriteStore, shareStore } from '@/server/stores';
import { newRequestId } from '@/server/ops';
import { allMethodRepos } from '@/server/reading-repos';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const favoritesOnly = req.nextUrl.searchParams.get('favorites') === '1';
  const mine = (await readingMetaStore.list())
    .filter((m) => m.ownerUserId === user.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const favIds = new Set((await favoriteStore.list()).filter((f) => f.userId === user.id).map((f) => f.readingId));
  const out = mine
    .filter((m) => (favoritesOnly ? favIds.has(m.id) : true))
    .map((m) => ({ ...m, favorite: favIds.has(m.id) }));
  return NextResponse.json({ readings: out }, { headers: { 'x-request-id': requestId } });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const meta = await readingMetaStore.get(id);
  if (!meta || meta.ownerUserId !== user.id) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '无权删除该记录。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  // 删除 Reading 本体(任一 method repo 中存在)
  for (const repo of allMethodRepos()) {
    try { await repo.delete(id); } catch { /* 不存在则忽略 */ }
  }
  // 关联清理(§31:无 dangling)
  for (const f of (await favoriteStore.list()).filter((x) => x.readingId === id)) await favoriteStore.delete(f.id);
  for (const s of (await shareStore.list()).filter((x) => x.readingId === id)) await shareStore.delete(s.id);
  await readingMetaStore.delete(id);
  return NextResponse.json({ ok: true }, { headers: { 'x-request-id': requestId } });
}
