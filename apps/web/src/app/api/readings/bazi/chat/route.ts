/**
 * POST /api/readings/bazi/chat — Grounded Follow-up Chat(Stage 5-B)
 * { sessionId, message } → 基于不可变 session chart + 知识 + 会话上下文回答。
 * 禁止提交 chartOverride/knowledgeOverride/systemPrompt(仅 sessionId+message)。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { globalSessionStore, runChatTurn, dispatchDomainChat, registerBaziRelationshipDomain } from '@fate-platform/interpretation-core';
import type { GroundedChatResponse } from '@fate-platform/interpretation-core';
import type { BaziChartData } from '@fate-platform/schemas';

// 注册 bazi.relationship 到平台 Domain Registry(幂等;route 级唯一注册点)
registerBaziRelationshipDomain();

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
  const session = lookup.session as import('@fate-platform/interpretation-core').ReadingSession<BaziChartData>;

  try {
    // Stage 6-0 V2 冻结(§46/§47):contextual intent → resolve domain → ensure domain → dispatch。
    // 不再由 session.domainExists 单独决定;关系域问题即使来自 core session 也自动进入关系域。
    const history = session.conversation.filter((m) => m.role === 'user').map((m) => m.content).slice(-3);
    const dispatched = await dispatchDomainChat(session, message, history);
    if (dispatched) {
      const { response } = dispatched.result;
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