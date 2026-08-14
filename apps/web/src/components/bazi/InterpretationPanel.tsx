'use client';

import type {
  BaziInterpretation,
  InterpretationCitations,
  InterpretationSection,
} from '@fate-platform/interpretation-core';
import { Button, LoadingState } from '@fate-platform/ui';

export interface InterpretationPanelProps {
  status: 'idle' | 'loading' | 'ready' | 'error';
  interpretation: BaziInterpretation | null;
  citations: InterpretationCitations | null;
  error: string | null;
  onRetry: () => void;
}

/** chartRef 友好显示 */
const CHART_REF_LABELS: Record<string, string> = {
  fourPillars: '四柱',
  'fourPillars.year': '年柱',
  'fourPillars.month': '月柱',
  'fourPillars.day': '日柱(日主)',
  'fourPillars.hour': '时柱',
  fiveElements: '五行分布',
  tenGods: '十神',
  'dayun.direction': '大运方向',
  'dayun.startAge': '起运年龄',
  'dayun.startDate': '起运日期',
  'dayun.cycles': '大运周期',
};

function friendlyChartRef(ref: string): string {
  return CHART_REF_LABELS[ref] ?? ref;
}

/**
 * InterpretationPanel — AI 解读内容区(Stage 5-A)
 * - 每节「为什么这么说」:盘面事实 + 知识条目 + 来源(不展示模型思维过程,§82-83);
 * - Loading 文案:正在根据命盘与知识依据整理解释(§79);
 * - 失败:显示"命盘已生成,解释服务暂不可用"(§80),不伪造 fallback。
 */
export function InterpretationPanel({
  status,
  interpretation,
  citations,
  error,
  onRetry,
}: InterpretationPanelProps) {
  if (status === 'loading') {
    return (
      <div aria-live="polite">
        <LoadingState label="正在根据命盘与知识依据整理解释……" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div role="alert" className="ink-panel p-5 text-center">
        <p className="text-body text-text-primary">
          命盘已经生成,但解释服务暂时不可用。
        </p>
        <p className="mt-1 text-body-sm text-text-muted">你仍可查看命盘和依据。</p>
        <p className="mt-2 text-caption text-text-muted">{error}</p>
        <Button variant="ghost" size="sm" className="mt-3" onClick={onRetry}>
          重试生成
        </Button>
      </div>
    );
  }

  if (status !== 'ready' || !interpretation) {
    return (
      <div className="ink-panel p-5">
        <p className="text-body-sm text-text-muted">
          提交出生信息并完成排盘后,将在这里生成基于命盘与知识依据的 AI 辅助解读。
        </p>
      </div>
    );
  }

  const sectionItems: Array<{ key: string; title: string; section: InterpretationSection }> = [];
  const pushSection = (key: string, sec?: InterpretationSection) => {
    if (sec) sectionItems.push({ key, title: sec.title, section: sec });
  };
  pushSection('summary', interpretation.summary);
  pushSection('selfUnderstanding', interpretation.selfUnderstanding);
  pushSection('learningAndGrowth', interpretation.learningAndGrowth);
  pushSection('relationships', interpretation.relationships);
  pushSection('currentCycle', interpretation.currentCycle);
  pushSection('suggestions', interpretation.suggestions);
  const sections = sectionItems;

  const knowledgeTitle = (id: string) =>
    citations?.knowledge.find((c) => c.knowledgeId === id)?.title ?? id;

  return (
    <div aria-live="polite" className="space-y-4">
      {sections.map(({ key, title, section }) => (
        <section key={key} className="ink-panel p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">{title}</h3>
          <p className="mt-2 whitespace-pre-line text-body text-text-secondary">{section.content}</p>

          {/* 为什么这么说 */}
          <details className="mt-3 rounded-lg border border-border bg-surface px-3 py-2">
            <summary className="cursor-pointer text-label font-medium text-text-secondary">
              为什么这么说
            </summary>
            <div className="mt-2 space-y-2 text-body-sm text-text-muted">
              {section.chartRefs.length > 0 ? (
                <p>
                  盘面事实:{section.chartRefs.map((r) => friendlyChartRef(r)).join(' · ')}
                </p>
              ) : null}
              {section.knowledgeRefs.length > 0 ? (
                <p>知识依据:{section.knowledgeRefs.map((id) => knowledgeTitle(id)).join(' · ')}</p>
              ) : null}
              {section.knowledgeRefs.length > 0 ? (
                <ul className="space-y-1">
                  {section.knowledgeRefs.map((id) => {
                    const c = citations?.knowledge.find((x) => x.knowledgeId === id);
                    return c && c.sources.length > 0 ? (
                      <li key={id}>
                        {c.title} — 来源:{c.sources.map((s) => s.name).join(' / ')}
                      </li>
                    ) : null;
                  })}
                </ul>
              ) : null}
            </div>
          </details>
        </section>
      ))}

      {interpretation.limitations.length > 0 ? (
        <div className="ink-panel p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">局限与说明</h3>
          <ul className="mt-2 list-inside list-disc space-y-1 text-body-sm text-text-muted">
            {interpretation.limitations.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}