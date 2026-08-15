/**
 * POST /api/readings/bazi/interpret — 八字 Evidence-grounded AI 解读(Stage 5-A;Stage 5-B 增加 Session;Stage 5-C 支持 domain=relationship)
 *
 * 请求:{ mode: 'simple'|'detailed'|'learning', input: {birthDate,birthTime,gender?,timezone}, question?, domain? }
 * domain: 'core'|'relationship'(默认 core)。relationship 走关系专题解读管线(意图路由+关系特征+守卫)。
 * 服务器重建可信 Chart + KnowledgeContext(不信任前端 chart/context);
 * 建立 ReadingSession(chart immutable;TTL 60min),返回 sessionId 供 Follow-up Chat 使用;
 * LLM 密钥 server-only;响应仅含结构化 interpretation + citations + warnings + metadata + session 公开数据。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ValidationError } from '@fate-platform/method-core';
import { globalSessionStore, runInterpretationPipeline, runRelationshipAnalysis } from '@fate-platform/interpretation-core';
import type {
  BaziInterpretation,
  InterpretationCitations,
  InterpretationMode,
  InterpretRequest,
} from '@fate-platform/interpretation-core';
import type { RelationshipInterpretation } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

/** bazi 类型化 session store(globalThis 单例,chart 泛型窄化为 BaziChartData) */
const baziSessionStore = globalSessionStore as unknown as import('@fate-platform/interpretation-core').SessionStore<import('@fate-platform/schemas').BaziChartData>;

export interface SessionPublic {
  id: string;
  method: string;
  chart: import('@fate-platform/schemas').FortuneChart<import('@fate-platform/schemas').BaziChartData>;
  createdAt: string;
}

export type InterpretApiResponse =
  | { sessionId: string; session: SessionPublic; interpretation: BaziInterpretation; citations: InterpretationCitations }
  | { sessionId: string; session: SessionPublic; domain: 'relationship'; interpretation: RelationshipInterpretation }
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
  const question =
    typeof record.question === 'string' && record.question.trim().length > 0
      ? record.question.trim().slice(0, 200)
      : undefined;

  const domain = record.domain === 'relationship' ? 'relationship' : 'core';
  const interpretReq: InterpretRequest = { mode: mode as InterpretationMode, input: input as Record<string, unknown>, question };

  try {
    if (domain === 'relationship') {
      const relOut = await runRelationshipAnalysis({ input: input as Record<string, unknown>, question });
      const relSession = baziSessionStore.create({
        chart: relOut.chart,
        knowledgeContext: relOut.context,
        domains: {
          'bazi.relationship': { features: relOut.features, interpretation: relOut.interpretation, createdAt: new Date().toISOString(), version: 'bazi.relationship@0.1.0' },
        },
      });
      const relPub: SessionPublic = {
        id: relSession.id,
        method: relSession.method,
        chart: relSession.chart,
        createdAt: relSession.metadata.createdAt,
      };
      return NextResponse.json({ sessionId: relSession.id, session: relPub, domain: 'relationship', interpretation: relOut.interpretation });
    }
    const out = await runInterpretationPipeline(interpretReq);
    // ReadingSession(chart = immutable truth;对话上下文;TTL 60min)
    const session = baziSessionStore.create({
      chart: out.chart,
      knowledgeContext: out.context,
      initialInterpretation: out.interpretation,
    });
    const pub: SessionPublic = {
      id: session.id,
      method: session.method,
      chart: session.chart,
      createdAt: session.metadata.createdAt,
    };
    return NextResponse.json({ sessionId: session.id, session: pub, interpretation: out.interpretation, citations: out.citations });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: { code: 'validation', message: err.errors.map((e) => e.message).join('; ') || '输入校验失败。' } }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : '解释生成失败。';
    return NextResponse.json({ error: { code: 'interpretation', message: '解释生成失败,请稍后重试。(' + message.slice(0, 120) + ')' } }, { status: 500 });
  }
}