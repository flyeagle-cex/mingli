/**
 * GET /api/readings/astrology/[id] — 读取已创建 Reading(§22)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { globalAstrologyStore } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const r = globalAstrologyStore.get(id);
  if (!r) return NextResponse.json({ error: { code: 'SESSION_NOT_FOUND', message: 'Reading 不存在或已过期。' } }, { status: 404 });
  return NextResponse.json({
    readingId: r.readingId, chartId: r.chartId, method: r.method,
    chart: r.chart, features: r.features, evidence: r.evidence,
    interpretation: r.interpretation, conversation: r.conversation,
    warnings: r.warnings, createdAt: r.createdAt,
  });
}
