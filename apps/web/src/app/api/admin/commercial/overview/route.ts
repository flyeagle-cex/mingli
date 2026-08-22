/**
 * GET /api/admin/commercial/overview(Stage 8-C.13,§60-§64)—— 商业指标(经济元数据;无隐私内容/无虚假 Revenue)。
 */
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/server/auth';
import { newRequestId } from '@/server/ops';
import { usageSummaryToday, costSummaryToday } from '@/server/economy/usage-service';
import { getSqlDriver } from '@/server/db/sql-driver';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const requestId = newRequestId();
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: { code: 'FORBIDDEN', message: '需要管理员权限。' } }, { status: 403, headers: { 'x-request-id': requestId } });
  }
  const usage = await usageSummaryToday();
  const cost = await costSummaryToday();
  const totals = await getSqlDriver().query(
    `SELECT (SELECT count(*)::int FROM users) AS users,
            (SELECT count(*)::int FROM usage_records) AS usage_total,
            (SELECT count(*)::int FROM credit_ledger WHERE entry_type='GRANT') AS grants,
            (SELECT count(*)::int FROM credit_ledger WHERE entry_type='REFUND') AS refunds`,
  );
  const t = totals[0] as Record<string, unknown>;
  return NextResponse.json({
    totals: { users: Number(t.users), usageTotal: Number(t.usage_total), grants: Number(t.grants), refunds: Number(t.refunds) },
    today: {
      readingConfirmed: usage.reading, chatConfirmed: usage.chat, refunds: usage.refunds, failed: usage.failed,
      aiCalls: cost.calls, inputTokens: cost.inputTokens, outputTokens: cost.outputTokens,
      estimatedCostMicrounits: cost.costMicrounits,
      costNote: '模型成本仅在配置 OFFICIAL_CONFIG 后为实际值;当前 CONFIG_REQUIRED(§31,不猜价格)。无 Revenue/GMV(本阶段无真实支付)。',
    },
  }, { headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } });
}
