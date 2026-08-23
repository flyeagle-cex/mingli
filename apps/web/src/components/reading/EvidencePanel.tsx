'use client';

import { useRef } from 'react';
import type { ReactNode } from 'react';

export interface EvidenceCitation {
  ruleId?: string;
  title?: string;
  source?: string;
}

export interface EvidenceItem {
  ruleId?: string;
  /** FortuneChartEvidence 兼容键(如 liuren:evidence 项用 rule 而非 ruleId/content) */
  rule?: string;
  content?: string;
  sourceRef?: string;
  source?: string;
  confidence?: string;
}

export interface EvidencePanelProps {
  sources?: EvidenceCitation[];
  evidence?: EvidenceItem[];
  facts?: string[];
  /** 所属方法(用于 evidence_opened 漏斗事件;纯事件名,不含用户数据) */
  method?: string;
  className?: string;
}

const CONFIDENCE_ZH: Record<string, string> = { high: '高', medium: '中', low: '低' };

function matchEvidence(sources: EvidenceCitation[], evidence: EvidenceItem[]): EvidenceItem[] {
  if (evidence.length === 0) return [];
  const ids = new Set(sources.map((s) => s.ruleId).filter((x): x is string => Boolean(x)));
  if (ids.size === 0) return evidence.slice(0, 6); // 无引用索引时直接展示盘面证据(如 liuren)
  return evidence.filter((e) => (e.ruleId && ids.has(e.ruleId)) || (e.rule && ids.has(e.rule))).slice(0, 6);
}

/**
 * EvidencePanel — 「为什么这么说?」解释依据面板(Stage 8-F,§52-§58)
 * Fact(盘面事实)与 Evidence(规则依据)与 Interpretation(AI 解释)三层可区分;
 * 默认折叠(native details),需要时可深入;纯展示,不触发任何 AI/计算。
 */
export function EvidencePanel({ sources = [], evidence = [], facts = [], method, className }: EvidencePanelProps) {
  const matched = matchEvidence(sources, evidence);
  const firedRef = useRef(false);
  const onToggle = (open: boolean) => {
    // Stage 8-G.20(§72):evidence_opened 漏斗事件(每次解读会话最多上报一次;失败绝不阻断)
    if (!open || firedRef.current || !method) return;
    firedRef.current = true;
    try {
      void fetch('/api/analytics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'evidence_opened', method }),
        keepalive: true,
      }).catch(() => {});
    } catch { /* non-blocking */ }
  };
  return (
    <details
      className={'rounded-xl border border-border bg-surface-raised ' + (className ?? '')}
      onToggle={(e) => onToggle((e.target as HTMLDetailsElement).open)}
    >
      <summary className="flex cursor-pointer select-none items-center gap-2 rounded-xl px-4 py-3 text-body-sm font-medium text-text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus">
        <span aria-hidden="true" className="text-seal">◈</span>
        为什么这么说?(盘面事实 · 解释依据 · 解释说明)
      </summary>
      <div className="space-y-4 border-t border-border px-4 py-3">
        {facts.length > 0 ? (
          <div>
            <p className="text-label font-medium text-text-muted">盘面事实(计算结果,非 AI 判断)</p>
            <ul className="mt-2 space-y-1">
              {facts.map((f, i) => (
                <li key={i} className="flex gap-2 text-body-sm text-text-secondary">
                  <span aria-hidden="true" className="text-seal">·</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {matched.length > 0 ? (
          <div>
            <p className="text-label font-medium text-text-muted">解释依据(规则来源,经人工审校)</p>
            <ul className="mt-2 space-y-2">
              {matched.map((e, i) => (
                <li key={e.ruleId ?? e.rule ?? i} className="rounded-lg border border-border bg-surface px-3 py-2 text-body-sm text-text-secondary">
                  <p className="text-text-primary">{e.content ?? e.rule ?? ''}</p>
                  <p className="mt-1 text-label text-text-muted">
                    依据:{e.sourceRef ?? e.source ?? '平台知识库'}{e.ruleId ?? e.rule ? ' · ' + (e.ruleId ?? e.rule) : ''}
                    {e.confidence ? ' · 置信度 ' + (CONFIDENCE_ZH[e.confidence] ?? e.confidence) : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {sources.length > 0 ? (
          <div>
            <p className="text-label font-medium text-text-muted">引用索引</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {sources.slice(0, 8).map((s, i) => (
                <li key={i} className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-label text-text-muted">
                  {s.title ?? s.ruleId ?? '依据'}{s.source ? ' · ' + s.source : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="text-label text-text-muted">
          解释(AI 生成)从传统体系的解释框架出发,基于上述事实与依据;不构成确定性判断,亦不代替专业意见。
        </p>
      </div>
    </details>
  );
}

export function renderIfContent(node: ReactNode, cond: boolean): ReactNode {
  return cond ? node : null;
}
