/**
 * GET /api/admin/overview(Stage 7-I,§24-25)—— 严格 Admin 权限(服务端校验,§25)
 */
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { readingMetaStore, feedbackStore, errorStore } from '@/server/stores';
import { newRequestId } from '@/server/ops';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const allMeta = await readingMetaStore.list();
  const readings = allMeta.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 50);
  const feedback = await feedbackStore.readLines?.(50) ?? [];
  const errors = await errorStore.readLines?.(50) ?? [];
  return NextResponse.json({
    stats: {
      totalReadings: allMeta.length,
      recentReadings: readings.length,
      feedbackCount: feedback.length,
      errorCount: errors.length,
    },
    recentReadings: readings,
    feedback: feedback.map((f) => ({ id: f.id, readingId: f.readingId, method: f.method, feedbackType: f.feedbackType, rating: f.rating, comment: f.comment.slice(0, 200), createdAt: f.createdAt })),
    errors: errors.map((e) => ({ id: e.id, requestId: e.requestId, route: e.route, errorType: e.errorType, status: e.status, message: e.message.slice(0, 200), createdAt: e.createdAt })),
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
