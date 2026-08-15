/**
 * POST /api/readings/bazi/chat — Grounded Follow-up Chat(Stage 5-B)
 * { sessionId, message } → 基于不可变 session chart + 知识 + 会话上下文回答。
 * 禁止提交 chartOverride/knowledgeOverride/systemPrompt(仅 sessionId+message)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { globalSessionStore, runChatTurn, runRelationshipChatTurn, ensureRelationshipOnSession, classifyBaziIntent } from '@fate-platform/interpretation-core';
import type { GroundedChatResponse } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';

export type ChatApiResponse =
  | { response: GroundedChatResponse; messageId: string }
  | { error: { code: string; message: string } };

export async function POST(req: NextRequest): Promise<NextResponse<ChatApiResponse>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } }, { status: 400 });
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const sessionId = typeof record.sessionId === 'string' ? record.sessionId.trim() : '';
  const message = typeof record.message === 'string' ? record.message.trim() : '';
  if (!sessionId) {
    // §7:真实错误码,不伪装成 expired
    return NextResponse.json({ error: { code: 'SESSION_ID_MISSING', message: '缺少 sessionId,请重新生成解读。' } }, { status: 400 });
  }
  if (!message) return NextResponse.json({ error: { code: 'SESSION_MESSAGE_MISSING', message: '缺少 message。' } }, { status: 400 });
  if (message.length > 1000) return NextResponse.json({ error: { code: 'MESSAGE_TOO_LONG', message: '消息过长(上限 1000 字)。' } }, { status: 400 });

  // §7:结构化 lookup,区分 not_found / expired
  const lookup = globalSessionStore.lookup(sessionId);
  if (lookup.status === 'not_found') {
    return NextResponse.json({ error: { code: 'SESSION_NOT_FOUND', message: '未找到该会话,请重新排盘或重新生成解读。' } }, { status: 404 });
  }
  if (lookup.status === 'expired') {
    return NextResponse.json({ error: { code: 'SESSION_EXPIRED', message: '当前会话已过期,请重新排盘或重新生成解读。' } }, { status: 410 });
  }
  const session = lookup.session;

  try {
    // Stage 5-C Runtime Hotfix:意图感知分发。
    // 关系域意图(姻缘/时机/相处/对象/地点/概念)即使来自 core session(未点「姻缘专题」),
    // 也从 session 的 immutable chart 现算 RelationshipFeatures 并挂载到同一 canonical session,
    // 再走关系域聊天 —— 不再退回 generic Bazi chat(修复真实 QA 5 个症状)。
    const history = session.conversation.filter((m) => m.role === 'user').map((m) => m.content).slice(-3);
    const rawIntent = classifyBaziIntent(message, history);
    const RELATIONSHIP_INTENTS = ['RELATIONSHIP_GENERAL', 'RELATIONSHIP_TIMING', 'RELATIONSHIP_PARTNER', 'RELATIONSHIP_INTERACTION', 'RELATIONSHIP_LOCATION', 'CONCEPT_EXPLANATION'];
    const isRelationship = RELATIONSHIP_INTENTS.includes(rawIntent) || (session.relationship && rawIntent !== 'PROMPT_INJECTION' && rawIntent !== 'RECALCULATION_REQUEST');
    if (isRelationship) {
      ensureRelationshipOnSession(session);
      const { response } = await runRelationshipChatTurn(session, message);
      const messageId = 'chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      session.conversation.push(
        { id: messageId + '-u', role: 'user', content: message, createdAt: new Date().toISOString(), sequence: session.conversation.length },
        { id: messageId, role: 'assistant', content: response.message, createdAt: new Date().toISOString(), sequence: session.conversation.length + 1, chartRefs: response.chartRefs, knowledgeRefs: response.knowledgeRefs, warnings: response.warnings },
      );
      return NextResponse.json({ response, messageId });
    }
    const { response } = await runChatTurn(session, message);
    const messageId = 'chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    session.conversation.push(
      { id: messageId + '-u', role: 'user', content: message, createdAt: new Date().toISOString(), sequence: session.conversation.length },
      { id: messageId, role: 'assistant', content: response.message, createdAt: new Date().toISOString(), sequence: session.conversation.length + 1, chartRefs: response.chartRefs, knowledgeRefs: response.knowledgeRefs, warnings: response.warnings },
    );
    return NextResponse.json({ response, messageId });
  } catch (err) {
    const m = err instanceof Error ? err.message : '追问失败。';
    return NextResponse.json({ error: { code: 'chat', message: '这次追问没有生成可靠回答,请重试。(' + m.slice(0, 120) + ')' } }, { status: 500 });
  }
}