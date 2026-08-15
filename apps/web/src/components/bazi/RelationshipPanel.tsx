'use client';

import { Button, LoadingState } from '@fate-platform/ui';

/** 关系专题解读的客户端类型(与 interpretation-core 的 RelationshipInterpretation 对齐) */
export interface RelationshipSectionUI {
  key: string;
  title: string;
  content: string;
  chartRefs: string[];
  featureRefs: string[];
  knowledgeRefs: string[];
}

export interface TimingWindowUI {
  year: number;
  ganzhi: string;
  attentionLevel: 'low' | 'medium' | 'high';
  evidenceStrength: 'limited' | 'moderate' | 'strong';
  description: string;
  relations: string[];
}

export interface RelationshipInterpretationUI {
  version: string;
  domain: 'relationship';
  intent: string;
  overview: RelationshipSectionUI;
  relationshipIndicators: RelationshipSectionUI;
  interactionPattern?: RelationshipSectionUI;
  currentCycle?: RelationshipSectionUI;
  timingOverview?: RelationshipSectionUI;
  timingWindows: TimingWindowUI[];
  limitations: string[];
  warnings: string[];
  metadata: { checks: Record<string, unknown> } | Record<string, never>;
}

export interface RelationshipPanelProps {
  status: 'idle' | 'loading' | 'ready' | 'error';
  interpretation: RelationshipInterpretationUI | null;
  error: string | null;
  onRetry: () => void;
}

/** 关系专题提问 chips(点击后可在后续追问中使用;本面板仅展示,真正提问在 FollowUpChat) */
export const RELATIONSHIP_QUESTION_CHIPS = [
  '我的姻缘整体怎么样?',
  '哪一年更值得关注?',
  '相处方式要注意什么?',
  '我和对方合不合?',
];

const ATTENTION_LABEL: Record<string, string> = { high: '重点观察', medium: '值得留意', low: '一般' };
const EVIDENCE_LABEL: Record<string, string> = { strong: '依据较集中', moderate: '依据中等', limited: '依据有限' };

function friendlyChartRef(ref: string): string {
  const map: Record<string, string> = {
    fourPillars: '四柱', 'fourPillars.day': '日柱(日主)', 'fourPillars.year': '年柱', 'fourPillars.month': '月柱', 'fourPillars.hour': '时柱',
    tenGods: '十神', 'dayun.direction': '大运方向', 'dayun.startAge': '起运年龄', 'dayun.startDate': '起运日期',
  };
  return map[ref] ?? ref;
}

/**
 * RelationshipPanel — 关系专题解读内容区(Stage 5-C)
 * - 时间窗口卡片:仅展示 attention=high 的明确窗口(§26;medium/low 由 LLM 在文字中参考);
 * - 每节「为什么这么说」:盘面事实 + 关系特征 + 知识条目(证据手风琴);
 * - 顶部展示限制声明;守卫通过与否记录在 metadata.checks。
 */
export function RelationshipPanel({ status, interpretation, error, onRetry }: RelationshipPanelProps) {
  if (status === 'loading') {
    return (
      <div aria-live="polite">
        <LoadingState label="正在围绕你的问题整理姻缘专题解读……" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div role="alert" className="ink-panel p-5 text-center">
        <p className="text-body text-text-primary">姻缘专题解读暂时不可用。</p>
        <p className="mt-1 text-body-sm text-text-muted">你仍可查看命盘与依据;也可以重新生成。</p>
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
          提交出生信息并完成排盘后,可围绕「姻缘 / 感情 / 关系」主题生成专题解读。
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {RELATIONSHIP_QUESTION_CHIPS.map((q) => (
            <span key={q} className="rounded-full border border-border bg-surface-raised px-3 py-1 text-body-sm text-text-muted">
              {q}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const it = interpretation;
  const sections = [
    { key: 'overview', title: it.overview.title, section: it.overview },
    { key: 'relationshipIndicators', title: it.relationshipIndicators.title, section: it.relationshipIndicators },
    ...(it.interactionPattern ? [{ key: 'interactionPattern', title: it.interactionPattern.title, section: it.interactionPattern }] : []),
    ...(it.currentCycle ? [{ key: 'currentCycle', title: it.currentCycle.title, section: it.currentCycle }] : []),
    ...(it.timingOverview ? [{ key: 'timingOverview', title: it.timingOverview.title, section: it.timingOverview }] : []),
  ];

  const checks = (it.metadata as { checks?: Record<string, string[]> } | undefined)?.checks ?? {};
  const guardClean =
    !checks.timingOverclaim?.length && !checks.locationHallucination?.length && !checks.partnerSpecifics?.length && !checks.safetyViolations?.length;

  return (
    <div aria-live="polite" className="space-y-4">
      {/* 时间窗口卡片(attention=high) */}
      {it.timingWindows.length > 0 ? (
        <section className="ink-panel p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">值得关注的时间窗口</h3>
          <p className="mt-1 text-caption text-text-muted">
            基于流年干支与命局的结构关系(立春年界;仅结构性观察,非具体日期,不作保证)。
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {it.timingWindows.map((w) => (
              <div key={w.year} className="rounded-xl border border-border bg-surface-raised p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-heading font-semibold text-text-primary">{w.year}</span>
                  <span className="font-serif text-body text-text-secondary">{w.ganzhi}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-seal/10 px-2 py-0.5 text-label text-seal">
                    {ATTENTION_LABEL[w.attentionLevel] ?? w.attentionLevel}
                  </span>
                  <span className="rounded-full bg-muted-gold/15 px-2 py-0.5 text-label text-text-secondary">
                    {EVIDENCE_LABEL[w.evidenceStrength] ?? w.evidenceStrength}
                  </span>
                </div>
                <p className="mt-2 text-body-sm text-text-secondary">{w.description}</p>
                {w.relations.length > 0 ? (
                  <p className="mt-1.5 text-caption text-text-muted">关系:{w.relations.join(' · ')}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* 解读小节 + 证据手风琴 */}
      {sections.map(({ key, title, section }) => (
        <section key={key} className="ink-panel p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">{title}</h3>
          <p className="mt-2 whitespace-pre-line text-body text-text-secondary">{section.content}</p>
          <details className="mt-3 rounded-lg border border-border bg-surface px-3 py-2">
            <summary className="cursor-pointer text-label font-medium text-text-secondary">为什么这么说</summary>
            <div className="mt-2 space-y-2 text-body-sm text-text-muted">
              {section.chartRefs.length > 0 ? (
                <p>盘面事实:{section.chartRefs.map((r) => friendlyChartRef(r)).join(' · ')}</p>
              ) : null}
              {section.featureRefs.length > 0 ? (
                <p>关系特征:{section.featureRefs.map((r) => r.replace(/^relationship\./, '')).join(' · ')}</p>
              ) : null}
              {section.knowledgeRefs.length > 0 ? (
                <p>知识依据:{section.knowledgeRefs.join(' · ')}</p>
              ) : null}
            </div>
          </details>
        </section>
      ))}

      {/* 限制与守卫状态 */}
      <section className="ink-panel p-5">
        <h3 className="font-serif text-heading-sm font-semibold text-text-primary">边界与限制</h3>
        <ul className="mt-2 space-y-1.5">
          {it.limitations.map((l, i) => (
            <li key={i} className="text-body-sm text-text-secondary">· {l}</li>
          ))}
          {(it.warnings ?? []).map((w, i) => (
            <li key={'w' + i} className="text-caption text-text-muted">提示:{w}</li>
          ))}
        </ul>
        <p className="mt-3 text-caption text-text-muted">
          {guardClean
            ? '输出已通过确定性守卫(无婚期/地点/对象特征等越界预测)。'
            : '部分越界表述已被系统修正,详见上方正文。'
          }
        </p>
      </section>
    </div>
  );
}
