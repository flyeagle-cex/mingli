/**
 * 对话消息 Schema(Stage 0 冻结)
 * 用于连续追问与 Chat 历史。
 */

export type MessageRole = 'user' | 'assistant' | 'system';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  /** 若为 assistant 消息,附带的结构化解释(可选) */
  interpretation?: unknown;
  /** 请求追踪 */
  requestId?: string;
}

export interface ChatRequest {
  chartId: string;
  question: string;
  conversation: ChatMessage[];
}

export interface ChatResponse {
  message: ChatMessage;
  /** 是否需要重新排盘(false = 使用 chartId 对应盘面) */
  recompute: false;
}
