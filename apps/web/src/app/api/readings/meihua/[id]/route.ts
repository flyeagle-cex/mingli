/**
 * GET /api/readings/meihua/[id](Stage 6-G,§40)— 持久化读取(divination immutable,§11)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getReading, PlatformErrorImpl } from '@fate-platform/interpretation-core';
import { meihuaRepo } from '../_repo';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const r = await getReading(meihuaRepo, id);
  if (!r) {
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