'use client';

import { useState } from 'react';
import { Button, Input } from '@fate-platform/ui';
import type { InterpretationCitations } from '@fate-platform/interpretation-core';

export interface FollowUpChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  chartRefs?: string[];
  knowledgeRefs?: string[];
  warnings?: string[];
}

export interface FollowUpChatProps {
  /** 当前 Reading Session(无 session 则禁用) */
  sessionId: string | null;
  /** interpret 返回的引用(用于把 knowledgeRefs 显示为标题) */
  citations?: InterpretationCitations | null;
  /** 用户选择重新排盘时回调 */
  onRecalcRequested?: () => void;
  /** Stage 5-C:会话为关系专题(domain=relationship)时使用关系主题建议 */
  relationship?: boolean;
  className?: string;
}

const DEFAULT_SUGGESTIONS = ['什么是正官?', '我的五行分布怎么看?', '当前大运怎么看?'];
const RELATIONSHIP_SUGGESTIONS = ['我的姻缘整体怎么样?', '哪一年更值得关注?', '相处方式要注意什么?'];

/**
 * FollowUpChat — 真实 Grounded 追问(Stage 5-B)
 * 基于不可变 session chart + 知识依据;每轮返回结构化回答(含引用);
 * 失败不伪造;RECALCULATION 请求展示「重新排盘」按钮;依据可折叠。
 */
export function FollowUpChat({
  sessionId,
  citations,
  onRecalcRequested,
  relationship,
  className,
}: FollowUpChatProps) {
  const [messages, setMessages] = useState<FollowUpChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);

  const knowledgeTitle = (id: string) => citations?.knowledge.find((c) => c.knowledgeId === id)?.title ?? id;

  async function send(text: string) {
    if (!sessionId || !text.trim() || status === 'sending') return;
    const question = text.trim();
    setLastQuestion(question);
    setMessages((prev) => [...prev, { id: 'local-' + Date.now(), role: 'user', content: question }]);
    setInput('');
    setStatus('sending');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/readings/bazi/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, message: question }),
      });
      const data = (await res.json()) as
        | { response: { message: string; chartRefs: string[]; knowledgeRefs: string[]; warnings: string[]; intent: string } }
        | { error: { code: string; message: string } };
      if (!res.ok || !('response' in data)) {
        throw new Error('error' in data ? data.error.message : '追问失败。');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: 'ai-' + Date.now(),
          role: 'assistant',
          content: data.response.message,
          chartRefs: data.response.chartRefs ?? [],
          knowledgeRefs: data.response.knowledgeRefs ?? [],
          warnings: data.response.warnings ?? [],
        },
      ]);
      setStatus('idle');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '这次追问没有生成可靠回答,请重试。');
      setStatus('error');
    }
  }

  function retry() {
    if (lastQuestion) void send(lastQuestion);
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-heading font-semibold text-text-primary">AI 继续追问</h3>
        {sessionId ? (
          <span className="rounded-full bg-muted-gold/15 px-2.5 py-1 text-label text-text-secondary">
            {relationship ? '基于命盘 · 关系专题' : '基于当前命盘与知识依据'}
          </span>
        ) : (
          <span className="rounded-full bg-border px-2.5 py-1 text-label text-text-muted">需先完成排盘</span>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {messages.length === 0 ? (
          <div className="space-y-1.5">
            <p className="text-body-sm text-text-muted">你可以继续追问,例如:</p>
            <div className="flex flex-wrap gap-2">
              {(relationship ? RELATIONSHIP_SUGGESTIONS : DEFAULT_SUGGESTIONS).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void send(q)}
                  disabled={!sessionId || status === 'sending'}
                  className="rounded-full border border-border bg-surface-raised px-3 py-1 text-body-sm text-text-secondary transition-colors hover:border-seal/40 hover:text-text-primary disabled:opacity-40"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul className="space-y-3" aria-live="polite">
            {messages.map((m) => (
              <li
                key={m.id}
                className={
                  m.role === 'user'
                    ? 'rounded-xl border border-border bg-surface-raised px-4 py-3 text-body-sm text-text-primary'
                    : 'ink-panel px-4 py-3'
                }
              >
                <p className="whitespace-pre-line text-body-sm text-text-secondary">{m.content}</p>
                {m.role === 'assistant' && (m.chartRefs?.length || m.knowledgeRefs?.length) ? (
                  <details className="mt-2 rounded-lg border border-border bg-surface px-3 py-1.5">
                    <summary className="cursor-pointer text-label text-text-muted">依据</summary>
                    <div className="mt-1.5 space-y-1 text-caption text-text-muted">
                      {m.chartRefs && m.chartRefs.length > 0 ? (
                        <p>盘面事实:{m.chartRefs.join(' · ')}</p>
                      ) : null}
                      {m.knowledgeRefs && m.knowledgeRefs.length > 0 ? (
                        <p>知识条目:{m.knowledgeRefs.map((id) => knowledgeTitle(id)).join(' · ')}</p>
                      ) : null}
                    </div>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {status === 'error' ? (
          <div role="alert" className="rounded-lg border border-danger/30 bg-surface px-4 py-2.5 text-body-sm text-text-secondary">
            {errorMsg}
            <button type="button" onClick={retry} className="ml-2 text-label font-medium text-seal underline underline-offset-2">
              重试
            </button>
          </div>
        ) : null}

        {status === 'sending' ? (
          <p className="text-body-sm text-text-muted" aria-live="polite">
            正在根据命盘与知识依据整理回答……
          </p>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="flex items-center gap-2"
        >
          <Input
            id="chat-input"
            label="继续追问"
            placeholder={relationship ? '继续提问(如:哪一年更值得关注?)' : '继续提问(如:正官是什么意思?)'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!sessionId || status === 'sending'}
            maxLength={1000}
          />
          <Button type="submit" disabled={!sessionId || !input.trim() || status === 'sending'}>
            发送
          </Button>
        </form>
        <p className="text-caption text-text-muted">
          回答基于当前命盘与已收录知识依据,仅用于文化探索与自我反思。
        </p>
        <button
          type="button"
          onClick={onRecalcRequested}
          className="text-label font-medium text-text-secondary underline underline-offset-2 transition-colors hover:text-text-primary"
        >
          重新排盘(修改出生信息)
        </button>
      </div>
    </div>
  );
}