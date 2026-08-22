/**
 * POST /api/admin/payments/review/[id]/action(§20)—— 人工审核安全动作(全部走正式 domain service;
 * 禁 Set credits / Set ends_at / 直接改库履约,§20/§36 E12)。
 * 动作:REFRESH_PROVIDER_STATUS(订单 recovery)/ RETRY_FULFILLMENT(订单 recovery)/
 *      RETRY_REFUND_STATUS(退款恢复)/ ISSUE_REFUND(请求退款)/ MARK_REVIEWED / ESCALATE。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { getManualReview, transitionManualReview } from '@/server/payments/manual-reviews';
import { recoverOrder } from '@/server/payments/recovery';
import { recoverRefund, requestRefund } from '@/server/payments/refunds';
import { consumePaymentRateLimitTestScaled } from '@/server/payments/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const rl = await consumePaymentRateLimitTestScaled('admin-review-action:' + admin.id, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: { code: 'RATE_LIMITED', message: '请求过于频繁。' } }, { status: 429, headers: { 'x-request-id': requestId } });
  }
  const { id } = await ctx.params;
  let b: Record<string, unknown> = {};
  try { b = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '请求体不是合法 JSON。' } }, { status: 400, headers: { 'x-request-id': requestId } }); }
  const action = typeof b.action === 'string' ? b.action : '';
  const reason = typeof b.reason === 'string' ? b.reason.slice(0, 200) : '';
  const review = await getManualReview(id);
  if (!review) {
    return NextResponse.json({ error: { code: 'NOT_FOUND', message: '人工审核不存在。' } }, { status: 404, headers: { 'x-request-id': requestId } });
  }
  try {
    switch (action) {
      case 'REFRESH_PROVIDER_STATUS':
      case 'RETRY_FULFILLMENT': {
        if (!review.orderId) throw new Error('该审核无关联订单');
        const r = await recoverOrder(review.orderId, { trigger: 'MANUAL', correlationId: review.correlationId });
        await transitionManualReview({ id, to: 'REVIEWING', actorUserId: admin.id, reason: action + ':' + r.outcome });
        return NextResponse.json({ ok: true, action, recovery: { outcome: r.outcome, detail: r.detail } }, { headers: { 'x-request-id': requestId } });
      }
      case 'RETRY_REFUND_STATUS': {
        if (!review.refundId) throw new Error('该审核无关联退款');
        const r = await recoverRefund(review.refundId);
        await transitionManualReview({ id, to: 'REVIEWING', actorUserId: admin.id, reason: action + ':' + r.outcome });
        return NextResponse.json({ ok: true, action, recovery: r }, { headers: { 'x-request-id': requestId } });
      }
      case 'ISSUE_REFUND': {
        if (!review.orderId) throw new Error('该审核无关联订单');
        if (!reason) throw new Error('ISSUE_REFUND 必须提供 reason');
        const amountMinor = typeof b.amountMinor === 'number' ? Math.floor(b.amountMinor) : undefined;
        const r = await requestRefund({ orderId: review.orderId, adminUserId: admin.id, reason, amountMinor, correlationId: review.correlationId });
        await transitionManualReview({ id, to: 'REVIEWING', actorUserId: admin.id, reason: 'ISSUE_REFUND:' + r.refundId });
        return NextResponse.json({ ok: true, action, refund: r }, { headers: { 'x-request-id': requestId } });
      }
      case 'MARK_REVIEWED': {
        const r = await transitionManualReview({ id, to: 'RESOLVED', actorUserId: admin.id, reason: reason || '人工确认' });
        return NextResponse.json({ ok: true, action, review: r }, { headers: { 'x-request-id': requestId } });
      }
      case 'ESCALATE': {
        const r = await transitionManualReview({ id, to: 'ESCALATED', actorUserId: admin.id, reason: reason || '升级处理' });
        return NextResponse.json({ ok: true, action, review: r }, { headers: { 'x-request-id': requestId } });
      }
      default:
        return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: '未知动作:' + action } }, { status: 400, headers: { 'x-request-id': requestId } });
    }
  } catch (e) {
    return NextResponse.json({ error: { code: 'ACTION_REJECTED', message: (e as Error).message } }, { status: 409, headers: { 'x-request-id': requestId } });
  }
}
