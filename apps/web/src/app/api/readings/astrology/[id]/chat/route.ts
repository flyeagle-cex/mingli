/**
 * POST /api/readings/astrology/[id]/chat — 追问(同一 chartId,§32)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { globalAstrologyStore, runAstrologyChat } from '@fate-platform/interpretation-core';
import { createAstrologyKnowledgeBase } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

const kb = createAstrologyKnowledgeBase();

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const r = globalAstrologyStore.get(id);
  if (!r) return NextResponse.json({ error: { code: 'SESSION_NOT_FOUND', message: 'Reading 不存在或已过期。' } }, { status: 404 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.message === 'string' ? record.message.trim() : '';
  if (!question) return NextResponse.json({ error: { code: 'INPUT_INVALID', message: '缺少 message。' } }, { status: 400 });
  try {
    const out = await runAstrologyChat({ chartId: r.chartId, chart: r.chart.chart, features: r.features, question, conversation: r.conversation }, { knowledgeBase: kb });
    r.conversation.push(
      { role: 'user', content: question, createdAt: new Date().toISOString() },
      { role: 'assistant', content: out.message, createdAt: new Date().toISOString() },
    );
    return NextResponse.json({ response: out });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '追问失败。';
    return NextResponse.json({ error: { code: 'INTERPRETATION_FAILED', message: '这次追问没有生成可靠回答,请重试。(' + msg.slice(0, 100) + ')' } }, { status: 500 });
  }
}