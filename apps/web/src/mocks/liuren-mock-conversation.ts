/**
 * liuren-mock-conversation — 大六壬 Mock 对话(Stage 1-A Mock Infrastructure)
 *
 * ⚠️ MOCK_ONLY / NOT_REAL_CALCULATION
 * 本数据为 UI 原型占位对话,非真实 AI 回答。
 *
 * 结构遵循 packages/schemas 冻结的 ChatMessage / ChatRequest 契约。
 */

import type { ChatMessage, ChatRequest } from '@fate-platform/schemas';

export const MOCK_ONLY = true;
export const NOT_REAL_CALCULATION = true;

export const liurenMockConversation: ChatMessage[] = [
  {
    id: 'msg-001',
    role: 'user',
    content: 'Mock:如何规划接下来的学习?',
    createdAt: '2026-08-14T12:00:00.000Z',
  },
  {
    id: 'msg-002',
    role: 'assistant',
    content:
      '(MOCK) 这是占位回复。真实连续追问将在 Skill 与 AI 解读接入后可用,并始终基于同一 chartId 的盘面回答。',
    createdAt: '2026-08-14T12:00:05.000Z',
    requestId: 'mock-req-001',
  },
];

export const liurenMockChatRequest: ChatRequest = {
  chartId: 'liuren-mock-chart-001',
  question: 'Mock:刚才说的三传是什么意思?',
  conversation: liurenMockConversation,
};

export const MOCK_CHAT_NOTE =
  'MOCK_ONLY / NOT_REAL_CALCULATION — 对话仅用于验证 UI 聊天链路,非真实 AI 输出';
