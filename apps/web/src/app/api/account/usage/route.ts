/**
 * GET /api/account/usage(Stage 8-C.12,§57)—— 本人使用情况(不暴露内部成本/他人数据)。
 */
import { NextResponse } from 'next/server';
import { currentUser } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { getPlanOfUser, getPlanDefinition, listUsage } from '@/server/economy/usage-service';
import { getAccount, listLedger } from '@/server/economy/credit-service';
import { utcDayStart } from '@/server/economy/types';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: '请先登录。' } }, { status: 401, headers: { 'x-request-id': requestId } });
  }
  const planId = await getPlanOfUser(user.id);
  const plan = await getPlanDefinition(planId);
  const account = await getAccount(user.id);
  const usage = await listUsage(user.id, 50);
  const dayStart = utcDayStart().toISOString();
  const today = usage.filter((u) => u.reservedAt >= dayStart);
  const quotaToday = {
    reading: today.filter((u) => u.product === 'READING_STANDARD' && u.quotaUsed === 1).length,
    chat: today.filter((u) => u.product === 'CHAT_FOLLOWUP' && u.quotaUsed === 1).length,
  };
  const ledger = await listLedger(user.id, 20);
  return NextResponse.json({
    plan: { id: planId, name: plan?.planName ?? planId, readingDailyQuota: plan?.readingDailyQuota ?? 0, chatDailyQuota: plan?.chatDailyQuota ?? 0, allowCreditUsage: plan?.allowCreditUsage ?? false },
    quotaToday,
    creditBalance: account.balance,
    creditsNote: '平台内部使用额度;当前不支持真钱充值(Stage 8-D 前为测试/平台额度)。',
    usage: usage.slice(0, 30).map((u) => ({
      id: u.id, product: u.product, method: u.method, status: u.status,
      quotaUsed: u.quotaUsed, creditsReserved: u.creditsReserved, pricingVersion: u.pricingVersion,
      reservedAt: u.reservedAt, confirmedAt: u.confirmedAt, failureCode: u.failureCode,
    })),
    ledger: ledger.slice(0, 10).map((l) => ({ id: l.id, entryType: l.entryType, amount: l.amount, balanceAfter: l.balanceAfter, reason: l.reason, createdAt: l.createdAt })),
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
