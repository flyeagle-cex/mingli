/**
 * GET /api/readings/meihua/[id](Stage 6-G,§40)— 持久化读取(divination immutable,§11)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getReading, PlatformErrorImpl } from '@fate-platform/interpretation-core';
import { meihuaRepo } from '../_repo';

import { currentUser, anonId } from '@/server/auth';
import { getReadingMeta, canAccessReading } from '@/server/owner';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const r = await getReading(meihuaRepo, id);
  if (!r) {
    const err = new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在或已删除。', status: 404 });
    return NextResponse.json({ error: err.toJSON() }, { status: 404 });
  }
  // Stage 7-D,§11:所有权检查(登录用户仅本人;匿名仅本 anon cookie;无 meta 的 legacy 记录放行)
  const meta = await getReadingMeta(id);
  if (meta && !canAccessReading(meta, { user: await currentUser(), anonId: await anonId() })) {
    // 平台错误码冻结(不扩展);授权拒绝用 404 语义(不暴露存在性)
    const err = new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在或已删除。', status: 404 });
    return NextResponse.json({ error: err.toJSON() }, { status: 404 });
  }

  return NextResponse.json({
    readingId: r.readingId, chartId: r.chartId, method: r.methodId,
    chart: r.chart, features: r.features,
    interpretation: r.interpretation, conversation: r.conversation,
    warnings: r.warnings, createdAt: r.createdAt,
  });
}