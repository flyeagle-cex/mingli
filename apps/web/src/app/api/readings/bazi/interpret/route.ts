/**
 * POST /api/readings/bazi/interpret — 八字 Evidence-grounded AI 解读(Stage 5-A)
 *
 * 请求:{ mode: 'simple'|'detailed'|'learning', input: {birthDate,birthTime,gender?,timezone}, question? }
 * 服务器重建可信 Chart + KnowledgeContext(不信任前端 chart/context,§14);
 * LLM 密钥 server-only(env DEEPSEEK_API_KEY 或 ~/.dsh/.credentials.yaml);
 * 响应仅含:structured interpretation + public citations + warnings + metadata(不含 prompt/key/reasoning)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ValidationError } from '@fate-platform/method-core';
import { runInterpretationPipeline } from '@fate-platform/interpretation-core';
import type { BaziInterpretation, InterpretationCitations, InterpretationMode, InterpretRequest } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

export type InterpretApiResponse =
  | { interpretation: BaziInterpretation; citations: InterpretationCitations }
  | { error: { code: string; message: string } };

const MODES: InterpretationMode[] = ['simple', 'detailed', 'learning'];

export async function POST(req: NextRequest): Promise<NextResponse<InterpretApiResponse>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } }, { status: 400 });
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const mode = record.mode;
  if (typeof mode !== 'string' || !MODES.includes(mode as InterpretationMode)) {
    return NextResponse.json({ error: { code: 'invalid_mode', message: 'mode 应为 simple / detailed / learning。' } }, { status: 400 });
  }
  const input = record.input;
  if (typeof input !== 'object' || input === null) {
    return NextResponse.json({ error: { code: 'invalid_input', message: 'input 缺失。' } }, { status: 400 });
  }
  const question = typeof record.question === 'string' && record.question.trim().length > 0 ? record.question.trim().slice(0, 200) : undefined;

  const interpretReq: InterpretRequest = { mode: mode as InterpretationMode, input: input as Record<string, unknown>, question };

  try {
    const out = await runInterpretationPipeline(interpretReq);
    return NextResponse.json({ interpretation: out.interpretation, citations: out.citations });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: { code: 'validation', message: err.errors.map((e) => e.message).join('; ') || '输入校验失败。' } }, { status: 400 });
    }
    // 解释失败:不伪造 fallback(§55-56);UI 显示"命盘已生成,解释暂不可用"
    const message = err instanceof Error ? err.message : '解释生成失败。';
    return NextResponse.json({ error: { code: 'interpretation', message: '解释生成失败,请稍后重试。(' + message.slice(0, 120) + ')' } }, { status: 500 });
  }
}