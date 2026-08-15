/**
 * POST /api/readings/astrology/[id]/interpret — 用已存 chart 生成/更新解释(§22/§23)
 * 不重新调用 Calculator(§22:不得重新生成另一份盘)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { globalAstrologyStore, runAstrologyInterpretation } from '@fate-platform/interpretation-core';
import { createAstrologyKnowledgeBase } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

const kb = createAstrologyKnowledgeBase();

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const r = globalAstrologyStore.get(id);
  if (!r) return NextResponse.json({ error: { code: 'SESSION_NOT_FOUND', message: 'Reading 不存在或已过期。' } }, { status: 404 });
  let body: unknown;
  try { body = await req.json(); } catch { body = {}; }
  const record = (body ?? {}) as Record<string, unknown>;
  const mode = (record.mode === 'detailed' || record.mode === 'learning') ? record.mode : 'concise';
  const question = typeof record.question === 'string' ? record.question : undefined;
  try {
    const out = await runAstrologyInterpretation({ chartId: r.chartId, chart: r.chart.chart, features: r.features, mode, question }, { knowledgeBase: kb });
    r.interpretation = out.interpretation;
    return NextResponse.json({ interpretation: out.interpretation, evidence: out.evidence });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '解读失败。';
    if (msg.includes('consistency')) return NextResponse.json({ error: { code: 'CONSISTENCY_CHECK_FAILED', message: msg.slice(0, 120) } }, { status: 422 });
    return NextResponse.json({ error: { code: 'INTERPRETATION_FAILED', message: '解读暂不可用,盘面已保留。(' + msg.slice(0, 100) + ')' } }, { status: 500 });
  }
}