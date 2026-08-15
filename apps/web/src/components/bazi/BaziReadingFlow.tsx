'use client';

import { useState } from 'react';
import { Button, Container, ErrorState, LoadingState, Section, Tabs } from '@fate-platform/ui';
import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import type {
  BaziInterpretation,
  InterpretationCitations,
  InterpretationMode,
} from '@fate-platform/interpretation-core';
import { BirthInputForm, type BirthInput } from '@/components/forms/BirthInputForm';
import { BaziChart } from '@/components/bazi/BaziChart';
import { InterpretationPanel } from '@/components/bazi/InterpretationPanel';
import { RelationshipPanel, type RelationshipInterpretationUI } from '@/components/bazi/RelationshipPanel';
import { FollowUpChat } from '@/components/reading/FollowUpChat';
import { MockNotice } from '@/components/reading/MockNotice';

export type ReadingFlowState = 'idle' | 'loading' | 'success' | 'error';

type Provider = 'real' | 'mock';

const MODE_LABELS: Record<InterpretationMode, string> = {
  simple: '简单解读',
  detailed: '详细解读',
  learning: '学习模式',
};

/**
 * BaziReadingFlow — 八字 Reading 流程(Stage 5-A:真实 AI 解读)
 *
 * 命盘/知识先显示,AI 解读异步生成(§77-78):
 * Calculator success → chart visible immediately → knowledge context → interpretation loading → result。
 * - 命盘 = 真实 Calculator;知识 = Stage 4 检索;解读 = Evidence-grounded LLM(真实);
 * - LLM 失败 → 解释区显示不可用,命盘与依据仍正常(§57);
 * - Follow-up Chat 仍 Mock 并明确标注。
 */
export function BaziReadingFlow() {
  const [state, setState] = useState<ReadingFlowState>('idle');
  const [chart, setChart] = useState<FortuneChart<BaziChartData> | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeContext | null>(null);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);
  const [lastInput, setLastInput] = useState<BirthInput | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [interpStatus, setInterpStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [interpretation, setInterpretation] = useState<BaziInterpretation | null>(null);
  const [citations, setCitations] = useState<InterpretationCitations | null>(null);
  const [interpMode, setInterpMode] = useState<InterpretationMode>('simple');
  const [interpError, setInterpError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Stage 5-C:关系专题(domain=relationship)
  const [relStatus, setRelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [relInterpretation, setRelInterpretation] = useState<RelationshipInterpretationUI | null>(null);
  const [relError, setRelError] = useState<string | null>(null);

  async function handleSubmit(input: BirthInput) {
    setLastInput(input);
    setErrorMsg(null);
    setState('loading');
    setInterpStatus('idle');
    setInterpretation(null);
    setCitations(null);
    setRelStatus('idle');
    setRelInterpretation(null);
    setRelError(null);

    try {
      const [chartRes, knowledgeRes] = await Promise.allSettled([
        fetch('/api/calculators/bazi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        }),
        fetch('/api/knowledge/bazi/context', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        }),
      ]);

      if (chartRes.status === 'rejected') throw new Error('排盘失败,请稍后重试。');
      const chartData = (await chartRes.value.json()) as
        | { provider: Provider; chart: FortuneChart<BaziChartData> }
        | { error: { code: string; message: string } };
      if (!chartRes.value.ok || !('chart' in chartData)) {
        const message = 'error' in chartData ? chartData.error.message : '排盘失败,请稍后重试。';
        throw new Error(message);
      }
      setChart(chartData.chart);
      setProvider(chartData.provider);

      if (knowledgeRes.status === 'fulfilled' && knowledgeRes.value.ok) {
        const kd = (await knowledgeRes.value.json()) as { context: KnowledgeContext };
        setKnowledge(kd.context);
        setKnowledgeError(null);
      } else {
        setKnowledge(null);
        setKnowledgeError('知识检索暂不可用,盘面仍为真实计算。');
      }

      setState('success');
      // 命盘已显示,AI 解读异步生成(不阻塞)
      void runInterpretation(input, 'simple');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '排盘失败,请稍后重试。');
      setState('error');
    }
  }

  async function runInterpretation(input: BirthInput, mode: InterpretationMode) {
    setInterpMode(mode);
    setInterpStatus('loading');
    setInterpError(null);
    try {
      const res = await fetch('/api/readings/bazi/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, input }),
      });
      const data = (await res.json()) as
        | { sessionId: string; interpretation: BaziInterpretation; citations: InterpretationCitations }
        | { error: { code: string; message: string } };
      if (!res.ok || !('interpretation' in data)) {
        throw new Error('error' in data ? data.error.message : '解释生成失败。');
      }
      setInterpretation(data.interpretation);
      setCitations(data.citations);
      setSessionId(data.sessionId);
      setInterpStatus('ready');
    } catch (err) {
      setInterpError(err instanceof Error ? err.message : '解释服务暂不可用。');
      setInterpStatus('error');
    }
  }

  async function runRelationship(input: BirthInput, question?: string) {
    setRelStatus('loading');
    setRelError(null);
    try {
      const res = await fetch('/api/readings/bazi/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'detailed', domain: 'relationship', input, question }),
      });
      const data = (await res.json()) as
        | { sessionId: string; domain: 'relationship'; interpretation: RelationshipInterpretationUI }
        | { error: { code: string; message: string } };
      if (!res.ok || !('interpretation' in data)) {
        throw new Error('error' in data ? data.error.message : '姻缘专题解读失败。');
      }
      setRelInterpretation(data.interpretation);
      setSessionId(data.sessionId);
      setRelStatus('ready');
    } catch (err) {
      setRelError(err instanceof Error ? err.message : '姻缘专题解读暂不可用。');
      setRelStatus('error');
    }
  }

  function handleReset() {
    setState('idle');
    setChart(null);
    setProvider(null);
    setKnowledge(null);
    setKnowledgeError(null);
    setLastInput(null);
    setErrorMsg(null);
    setInterpStatus('idle');
    setInterpretation(null);
    setCitations(null);
    setInterpError(null);
    setRelStatus('idle');
    setRelInterpretation(null);
    setRelError(null);
  }

  function handleModeChange(mode: string) {
    if (!lastInput) return;
    if (mode === 'chart') return; // 命盘详情 tab 不触发解读请求
    if (mode === 'relationship') {
      if (relStatus !== 'ready' && relStatus !== 'loading') void runRelationship(lastInput);
      return;
    }
    const m = mode as InterpretationMode;
    void runInterpretation(lastInput, m);
  }

  if (state === 'loading') {
    return (
      <Container size="md">
        <LoadingState label="正在排盘…" />
      </Container>
    );
  }

  if (state === 'error') {
    return (
      <Container size="md">
        <ErrorState
          title="排盘失败"
          message={errorMsg ?? '发生了一个意外错误,请稍后重试。'}
          action={
            <Button variant="ghost" size="sm" onClick={handleReset}>
              返回重新填写
            </Button>
          }
        />
      </Container>
    );
  }

  if (state === 'success' && chart) {
    const isReal = provider === 'real';
    return (
      <Container size="lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-heading font-semibold text-text-primary">本次探索</h2>
            <p className="mt-1 text-body-sm text-text-muted">
              {lastInput
                ? `${lastInput.birthDate} · ${lastInput.birthTime} · ${lastInput.birthPlace}`
                : ''}
              {lastInput?.gender
                ? ` · ${lastInput.gender === 'male' ? '男' : lastInput.gender === 'female' ? '女' : '其他'}`
                : ''}
            </p>
            <p className="mt-1 text-caption text-text-muted">
              命盘/知识:真实计算与检索 · 解读:AI 辅助(基于命盘与知识依据整理)
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isReal ? (
              <MockNotice message="排盘引擎 Beta · 真实确定性计算;AI 解读为辅助整理" />
            ) : (
              <MockNotice />
            )}
            <Button variant="ghost" size="sm" onClick={handleReset}>
              重新填写
            </Button>
          </div>
        </div>

        <div className="ink-panel mt-6 p-5 md:p-6">
          <BaziChart chart={chart.chart} />
        </div>

        <div className="mt-8">
          <Tabs
            aria-label="解读模式"
            defaultValue="simple"
            onValueChange={handleModeChange}
            items={[
              {
                value: 'simple',
                label: MODE_LABELS.simple,
                content: (
                  <InterpretationPanel
                    status={interpMode === 'simple' ? interpStatus : 'idle'}
                    interpretation={interpMode === 'simple' ? interpretation : null}
                    citations={interpMode === 'simple' ? citations : null}
                    error={interpMode === 'simple' ? interpError : null}
                    onRetry={() => lastInput && void runInterpretation(lastInput, 'simple')}
                  />
                ),
              },
              {
                value: 'detailed',
                label: MODE_LABELS.detailed,
                content: (
                  <InterpretationPanel
                    status={interpMode === 'detailed' ? interpStatus : 'idle'}
                    interpretation={interpMode === 'detailed' ? interpretation : null}
                    citations={interpMode === 'detailed' ? citations : null}
                    error={interpMode === 'detailed' ? interpError : null}
                    onRetry={() => lastInput && void runInterpretation(lastInput, 'detailed')}
                  />
                ),
              },
              {
                value: 'learning',
                label: MODE_LABELS.learning,
                content: (
                  <InterpretationPanel
                    status={interpMode === 'learning' ? interpStatus : 'idle'}
                    interpretation={interpMode === 'learning' ? interpretation : null}
                    citations={interpMode === 'learning' ? citations : null}
                    error={interpMode === 'learning' ? interpError : null}
                    onRetry={() => lastInput && void runInterpretation(lastInput, 'learning')}
                  />
                ),
              },
              {
                value: 'relationship',
                label: '姻缘专题',
                content: (
                  <RelationshipPanel
                    status={relStatus}
                    interpretation={relInterpretation}
                    error={relError}
                    onRetry={() => lastInput && void runRelationship(lastInput)}
                  />
                ),
              },
              {
                value: 'chart',
                label: '命盘详情',
                content: (
                  <div className="space-y-4">
                    <section className="ink-panel p-5">
                      <h3 className="font-serif text-heading-sm font-semibold text-text-primary">十神</h3>
                      <p className="mt-2 text-body text-text-secondary">
                        {chart.chart.tenGods?.join(' · ') ?? '暂无数据'}
                      </p>
                      <p className="mt-1 text-caption text-text-muted">
                        十神 = 四柱天干对日主的映射(确定性计算;含义解释见各解读模式)。
                      </p>
                    </section>
                    <section className="ink-panel p-5">
                      <h3 className="font-serif text-heading-sm font-semibold text-text-primary">大运</h3>
                      {chart.chart.dayun ? (
                        <>
                          <p className="mt-2 text-body-sm text-text-secondary">
                            {chart.chart.dayun.direction === 'forward' ? '顺排' : '逆排'} · 起运{' '}
                            {chart.chart.dayun.startAge} 岁(虚岁)· {chart.chart.dayun.startDate} 起
                          </p>
                          <ul className="mt-3 space-y-1.5">
                            {chart.chart.dayun.cycles.map((c) => (
                              <li
                                key={c.startYear}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-raised px-3 py-1.5 text-body-sm"
                              >
                                <span className="font-serif text-body font-semibold text-text-primary">
                                  {c.stem}
                                  {c.branch}
                                </span>
                                <span className="text-text-muted">
                                  {c.startAge}–{c.endAge} 岁 · {c.startYear}–{c.endYear}
                                </span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2 text-caption text-text-muted">
                            大运数据来自尚在继续独立验证中的排盘模块。
                          </p>
                        </>
                      ) : (
                        <p className="mt-2 text-body-sm text-text-muted">
                          需提供性别;当前未提供(或为其他),暂不计算大运。
                        </p>
                      )}
                    </section>
                    <section className="ink-panel p-5">
                      <h3 className="font-serif text-heading-sm font-semibold text-text-primary">
                        Calculator Evidence
                      </h3>
                      <p className="mt-1 text-caption text-text-muted">为什么得出这个盘面(确定性计算依据)</p>
                      <ul className="mt-2 space-y-2">
                        {(chart.evidence ?? []).map((e, i) => (
                          <li key={i} className="text-body-sm text-text-secondary">
                            · {e.rule}
                            {e.source ? (
                              <span className="mt-0.5 block text-caption text-text-muted">
                                来源:{e.source}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                    <section className="ink-panel p-5">
                      <h3 className="font-serif text-heading-sm font-semibold text-text-primary">
                        知识条目(Knowledge)
                      </h3>
                      {knowledgeError ? (
                        <p className="mt-2 text-body-sm text-text-muted">{knowledgeError}</p>
                      ) : knowledge && knowledge.entries.length > 0 ? (
                        <ul className="mt-3 space-y-2">
                          {knowledge.entries.map((e) => (
                            <li key={e.id} className="rounded-lg border border-border bg-surface-raised">
                              <details className="group px-3 py-2">
                                <summary className="flex cursor-pointer items-center justify-between gap-2 text-body-sm font-medium text-text-primary">
                                  <span>{e.title}</span>
                                  <span className="text-caption text-text-muted">{e.status}</span>
                                </summary>
                                <div className="mt-2 space-y-2 text-body-sm text-text-secondary">
                                  <p>{e.summary}</p>
                                  {e.professionalExplanation ? (
                                    <p className="text-text-muted">{e.professionalExplanation}</p>
                                  ) : null}
                                  {e.cautions && e.cautions.length > 0 ? (
                                    <ul className="space-y-0.5 text-caption text-text-muted">
                                      {e.cautions.map((c, i) => (
                                        <li key={i}>注意:{c}</li>
                                      ))}
                                    </ul>
                                  ) : null}
                                </div>
                              </details>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-body-sm text-text-muted">暂无对应知识条目。</p>
                      )}
                    </section>
                  </div>
                ),
              },
            ]}
          />
        </div>

        <div className="mt-10 border-t border-border pt-8">
          <FollowUpChat
            sessionId={sessionId}
            citations={citations}
            relationship={relStatus === 'ready'}
            onRecalcRequested={handleReset}
          />
        </div>
      </Container>
    );
  }

  return (
    <Section>
      <Container size="md">
        <BirthInputForm onSubmit={handleSubmit} />
      </Container>
    </Section>
  );
}