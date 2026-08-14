'use client';

import { useState } from 'react';
import { Button, Container, ErrorState, LoadingState, Section } from '@fate-platform/ui';
import type {
  BaziChartData,
  FortuneChart,
  Interpretation,
} from '@fate-platform/schemas';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import { BirthInputForm, type BirthInput } from '@/components/forms/BirthInputForm';
import { BaziChart } from '@/components/bazi/BaziChart';
import { InterpretationTabs } from '@/components/reading/InterpretationTabs';
import { FollowUpChat } from '@/components/reading/FollowUpChat';
import { MockNotice } from '@/components/reading/MockNotice';
import { createMockBaziInterpretation } from '@/mocks/bazi/bazi-mock-reading';

export type ReadingFlowState = 'idle' | 'loading' | 'success' | 'error';

type Provider = 'real' | 'mock';

/**
 * BaziReadingFlow — 八字 Reading 流程(Stage 3-A:真实 Calculator 接入)
 *
 * idle → loading → success / error
 * - 提交 → POST /api/calculators/bazi(服务端确定性排盘);
 * - Loading 绑定真实请求生命周期(无人为 Mock delay);
 * - 命盘 = 真实 Calculator(排盘引擎 Beta);解读/对话仍为演示 Mock,UI 明确标注。
 * - Real 失败 → ErrorState,不静默回退 Mock(§72/§73)。
 */
export function BaziReadingFlow() {
  const [state, setState] = useState<ReadingFlowState>('idle');
  const [chart, setChart] = useState<FortuneChart<BaziChartData> | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [interpretation, setInterpretation] = useState<Interpretation | null>(null);
  const [lastInput, setLastInput] = useState<BirthInput | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeContext | null>(null);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);

  async function handleSubmit(input: BirthInput) {
    setLastInput(input);
    setErrorMsg(null);
    setState('loading');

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

      // Calculator 结果:失败即整体错误(不静默回退 Mock)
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

      // 知识检索:失败不影响盘面(§53 Knowledge 消费 Calculator 输出)
      if (knowledgeRes.status === 'fulfilled' && knowledgeRes.value.ok) {
        const kd = (await knowledgeRes.value.json()) as { context: KnowledgeContext };
        setKnowledge(kd.context);
        setKnowledgeError(null);
      } else {
        setKnowledge(null);
        setKnowledgeError('知识检索暂不可用,盘面仍为真实计算。');
      }

      setInterpretation(createMockBaziInterpretation());
      setState('success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '排盘失败,请稍后重试。');
      setState('error');
    }
  }

  function handleReset() {
    setState('idle');
    setChart(null);
    setProvider(null);
    setInterpretation(null);
    setErrorMsg(null);
    setKnowledge(null);
    setKnowledgeError(null);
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
              命盘:{isReal ? '真实 Calculator(排盘引擎 Beta)' : '演示模式(Mock)'} · 解读/对话:演示内容(尚未接入 AI)
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isReal ? (
              <MockNotice message="排盘引擎 Beta · 真实确定性计算,Golden Cases 对拍待完成" />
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
          <InterpretationTabs
            lightContent={
              <div className="space-y-4">
                <MockNotice message="演示解读 · 尚未接入 AI" />
                {interpretation?.sections.map((section) => (
                  <section key={section.key} className="ink-panel p-5">
                    <h3 className="font-serif text-heading-sm font-semibold text-text-primary">
                      {section.title}
                    </h3>
                    <p className="mt-2 text-body text-text-secondary">{section.summary}</p>
                  </section>
                ))}
              </div>
            }
            proContent={
              <div className="space-y-4">
                <MockNotice message="专业命盘:四柱/五行/十神/大运为真实计算;文字解读仍为演示占位。" />
                <section className="ink-panel p-5">
                  <h3 className="font-serif text-heading-sm font-semibold text-text-primary">十神</h3>
                  <p className="mt-2 text-body text-text-secondary">
                    {chart.chart.tenGods?.join(' · ') ?? '暂无数据(演示占位)'}
                  </p>
                  <p className="mt-1 text-caption text-text-muted">
                    十神 = 四柱天干对日主的映射(确定性计算;含义解释属于后续 AI 阶段)。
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
                        大运为确定性计算(顺排/逆排/起运);吉凶解释属于后续 AI 解读阶段。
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
                  {chart.evidence && chart.evidence.length > 0 ? (
                    <ul className="mt-2 space-y-2">
                      {chart.evidence.map((e, i) => (
                        <li key={i} className="text-body-sm text-text-secondary">
                          <span className="font-medium text-text-primary">· </span>
                          {e.rule}
                          {e.source ? (
                            <span className="mt-0.5 block text-caption text-text-muted">
                              来源:{e.source}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-body-sm text-text-muted">暂无规则依据。</p>
                  )}
                </section>
                <section className="ink-panel p-5">
                  <h3 className="font-serif text-heading-sm font-semibold text-text-primary">
                    知识条目(Knowledge)
                  </h3>
                  <p className="mt-1 text-caption text-text-muted">
                    盘面结构对应的传统规则与说明(确定性检索,可展开)
                  </p>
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
                              {e.rules && e.rules.length > 0 ? (
                                <ul className="list-inside list-disc space-y-0.5">
                                  {e.rules.map((r, i) => (
                                    <li key={i}>{r}</li>
                                  ))}
                                </ul>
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
                    <p className="mt-2 text-body-sm text-text-muted">
                      当前盘面暂无对应知识条目(演示占位)。
                    </p>
                  )}
                </section>
              </div>
            }
          />
        </div>

        <div className="mt-10 border-t border-border pt-8">
          <FollowUpChat quickQuestions={interpretation?.followUpQuestions} />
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