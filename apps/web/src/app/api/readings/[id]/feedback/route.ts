/**
 * POST /api/readings/[id]/feedback(Stage 7-F,§17)
 * - 类型:interpretation_issue/calculation_issue/ui_issue/safety_issue/other;rating + 可选 comment(≤500 字);
 * - Feedback 只是运营输入,不修改任何生产规则。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { currentUser, anonId } from '@/server/auth';
import { feedbackStore, readingMetaStore, type Feedback } from '@/server/stores';
import { canAccessReading } from '@/server/owner';
import { newRequestId, trackEvent } from '@/server/ops';
import { consumeRateLimit } from '@/server/infra';

export const runtime = 'nodejs';

const TYPES = ['interpretation_issue', 'calculation_issue', 'ui_issue', 'safety_issue', 'other'];
const RATINGS = ['helpful', 'not_helpful', 'report'];

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const requestId = newRequestId();
  const { id } = await ctx.params;
  const user = await currentUser();
  const anon = await anonId();
  const meta = await readingMetaStore.get(id);
  if (!meta) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: '记录不存在。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  // 反馈允许本人(登录 owner 优先;匿名 owner 仅本 anon cookie)
  if (!canAccessReading(meta, { user, anonId: anon })) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '无权反馈该记录。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumeRateLimit('feedback:' + (user?.id ?? anon), 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '反馈提交过于频繁,请稍后重试。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { /* empty */ }
  const feedbackType = TYPES.includes(String(b.feedbackType)) ? String(b.feedbackType) : 'other';
  const rating = RATINGS.includes(String(b.rating)) ? String(b.rating) : 'report';
  const comment = typeof b.comment === 'string' ? b.comment.trim().slice(0, 500) : '';
  if (rating === 'report' && !comment) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '报告问题请附简要说明。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  const f: Feedback = {
    id: 'fb-' + randomUUID(),
    readingId: id,
    method: meta.method,
    userId: user?.id ?? null,
    feedbackType: feedbackType as Feedback['feedbackType'],
    rating: rating as Feedback['rating'],
    comment,
    createdAt: new Date().toISOString(),
  };
  await feedbackStore.appendLine?.(f);
  trackEvent({ event: 'feedback_submitted', method: meta.method, userId: user?.id ?? null, anonId: user ? null : anon });
  return NextResponse.json({ ok: true }, { headers: { 'x-request-id': requestId } });
}
