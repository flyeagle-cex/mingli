/**
 * POST /api/analytics/track(Stage 7-G,§18-19)—— fire-and-forget;失败绝不阻断业务
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { currentUser, anonId } from '@/server/auth';
import { trackEvent, newRequestId } from '@/server/ops';

export const runtime = 'nodejs';

const ALLOWED = new Set([
  'landing_view', 'method_selected', 'reading_started', 'form_submitted',
  'calculation_success', 'interpretation_success', 'reading_completed',
  'evidence_opened', 'chat_followup', 'favorite_added', 'favorite_removed', 'share_created', 'feedback_submitted',
]);

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = newRequestId();
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { /* empty */ }
  const event = ALLOWED.has(String(b.event)) ? String(b.event) : null;
  if (!event) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '未知事件类型。' } }, { status: 400, headers: { 'x-request-id': requestId } });
  }
  const method = typeof b.method === 'string' && b.method.length <= 20 ? b.method : undefined;
  const user = await currentUser();
  const anon = await anonId();
  trackEvent({ event, method, userId: user?.id ?? null, anonId: user ? null : anon, success: typeof b.success === 'boolean' ? b.success : undefined, latencyMs: typeof b.latencyMs === 'number' ? b.latencyMs : undefined });
  return NextResponse.json({ ok: true }, { headers: { 'x-request-id': requestId } });
}
