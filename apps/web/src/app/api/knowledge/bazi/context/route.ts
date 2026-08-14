/**
 * POST /api/knowledge/bazi/context — 八字知识检索(Stage 4)
 * 输入同 Calculator(出生信息)→ 计算真实盘面 → 构建 KnowledgeContext。
 * Knowledge 失败不影响 Calculator(UI 侧 chart 独立渲染)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ValidationError, calculateBaziFortuneChart } from '@fate-platform/method-core';
import { KnowledgeBase, buildKnowledgeContext } from '@fate-platform/knowledge-core';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';

export const runtime = 'nodejs';

let kb: KnowledgeBase | null = null;
function getKb(): KnowledgeBase {
  if (!kb) kb = new KnowledgeBase();
  return kb;
}

export type KnowledgeApiResponse =
  | { context: KnowledgeContext }
  | { error: { code: string; message: string } };

export async function POST(req: NextRequest): Promise<NextResponse<KnowledgeApiResponse>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } }, { status: 400 });
  }
  try {
    const chart = calculateBaziFortuneChart(body);
    const context = buildKnowledgeContext(getKb(), chart.chart);
    return NextResponse.json({ context });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: { code: 'validation', message: err.errors.map((e) => e.message).join('; ') || '输入校验失败。' } }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : '知识检索失败。';
    return NextResponse.json({ error: { code: 'knowledge', message: '知识检索失败:' + message } }, { status: 500 });
  }
}
