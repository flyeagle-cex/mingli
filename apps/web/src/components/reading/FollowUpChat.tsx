'use client';

import { useState } from 'react';
import { Button } from '@fate-platform/ui';
import type { ChatMessage } from '@fate-platform/schemas';
import { createMockReply, createMockUserMessage, MOCK_CHAT_REPLY } from '@/mocks/bazi/bazi-mock-conversation';
import { MockNotice } from './MockNotice';

export interface FollowUpChatProps {
  /** 快捷问题 */
  quickQuestions?: string[];
  className?: string;
}

const DEFAULT_QUICK_QUESTIONS = ['学习', '职业', '人际关系', '当前阶段', '详细解释'];

/**
 * FollowUpChat — 继续探索对话(Mock Conversation)
 *
 * 本阶段只做固定 Mock 回复,不调用任何 API、不根据盘面生成结论。
 * 未来六种方法复用。
 */
export function FollowUpChat({
  quickQuestions = DEFAULT_QUICK_QUESTIONS,
  className,
}: FollowUpChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [turn, setTurn] = useState(0);
  const [isReplying, setIsReplying] = useState(false);

  function appendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || isReplying) return;

    const nextTurn = turn + 1;
    const userMsg = createMockUserMessage(trimmed, nextTurn);
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTurn(nextTurn);
    setIsReplying(true);

    // 非常短的 Mock 延迟(仅演示状态切换,非真实请求)
    window.setTimeout(() => {
      const reply = createMockReply(trimmed, nextTurn + 1000);
      setMessages((prev) => [...prev, reply]);
      setIsReplying(false);
    }, 400);
  }

  return (
    <div className={className}>
      <h3 className="text-heading-sm font-semibold text-text-primary">继续探索</h3>
      <p className="mt-1 text-body-sm text-text-muted">
        你接下来最想了解什么?
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {quickQuestions.map((q) => (
          <Button
            key={q}
            variant="secondary"
            size="sm"
            onClick={() => appendQuestion(q)}
            disabled={isReplying}
          >
            {q}
          </Button>
        ))}
      </div>

      {/* 对话历史 */}
      <div className="mt-6 space-y-3" aria-live="polite">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={
              msg.role === 'user'
                ? 'ml-auto max-w-[85%] rounded-lg bg-ink px-4 py-2.5 text-body-sm text-paper'
                : 'mr-auto max-w-[85%] rounded-lg border border-border bg-surface-raised px-4 py-2.5 text-body-sm text-text-primary'
            }
          >
            {msg.content}
          </div>
        ))}
        {isReplying ? (
          <div className="mr-auto max-w-[85%] rounded-lg border border-border bg-surface-raised px-4 py-2.5 text-body-sm text-text-muted">
            正在回复…
          </div>
        ) : null}
      </div>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          appendQuestion(input);
        }}
      >
        <label htmlFor="followup-question" className="sr-only">
          继续提问
        </label>
        <div className="flex items-end gap-3">
          <textarea
            id="followup-question"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入你想继续了解的问题……"
            rows={2}
            className="min-h-20 flex-1 rounded-lg border border-border-strong bg-surface-raised px-3 py-2.5 text-body text-text-primary transition-colors duration-fast ease-ink focus:outline-none focus:ring-[3px] focus:ring-focus disabled:opacity-50"
          />
          <Button type="submit" disabled={isReplying || !input.trim()}>
            发送
          </Button>
        </div>
      </form>

      <MockNotice message={MOCK_CHAT_REPLY} className="mt-4" />
    </div>
  );
}
