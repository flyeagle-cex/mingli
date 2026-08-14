/**
 * bazi-mock-conversation — 八字 Mock 对话(Stage 1-C Mock Infrastructure)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位对话,非真实 AI 回答。
 *
 * 结构遵循 packages/schemas 冻结的 ChatMessage / ChatRequest 契约。
 */

import type { ChatMessage } from '@fate-platform/schemas';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

export const MOCK_CHAT_REPLY =
  '这是 Stage 1-C 的对话界面演示。真实解读将在后续 AI 阶段接入。';

export function createMockReply(question: string, turn: number): ChatMessage {
  return {
    id: `mock-msg-${turn}`,
    role: 'assistant',
    content: MOCK_CHAT_REPLY,
    createdAt: new Date().toISOString(),
    requestId: `mock-req-${turn}`,
  };
}

export function createMockUserMessage(question: string, turn: number): ChatMessage {
  return {
    id: `mock-msg-${turn}`,
    role: 'user',
    content: question,
    createdAt: new Date().toISOString(),
  };
}
