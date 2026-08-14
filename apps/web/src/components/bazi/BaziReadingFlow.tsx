'use client';

import { useState } from 'react';
import { Button, LoadingState, Section, Container } from '@fate-platform/ui';
import type { FortuneChart, Reading } from '@fate-platform/schemas';
import type { BaziMockChartData } from '@/mocks/bazi/bazi-mock-chart';
import { createBaziMockChart } from '@/mocks/bazi/bazi-mock-chart';
import { createBaziMockReading, MOCK_INTERPRETATION_NOTE } from '@/mocks/bazi/bazi-mock-reading';
import { BirthInputForm, type BirthInput } from '@/components/forms/BirthInputForm';
import { BaziChartMock } from '@/components/bazi/BaziChartMock';
import { InterpretationTabs } from '@/components/reading/InterpretationTabs';
import { FollowUpChat } from '@/components/reading/FollowUpChat';
import { MockNotice } from '@/components/reading/MockNotice';

export type ReadingFlowState = 'idle' | 'loading' | 'result';

const LOADING_STEPS = [
  '正在整理出生信息……',
  '正在生成命盘原型……',
  '正在准备解读……',
] as const;

/**
 * BaziReadingFlow — 八字 Reading 流程状态机
 *
 * idle → loading → result
 * 仅使用 React local state,不引入 Redux/Zustand。
 * 提交有效输入 → 极短 Mock 延迟 → Mock Reading。
 */
export function BaziReadingFlow() {
  const [state, setState] = useState<ReadingFlowState>('idle');
  const [loadingStep, setLoadingStep] = useState(0);
  const [chart, setChart] = useState<FortuneChart<BaziMockChartData> | null>(null);
  const [reading, setReading] = useState<Reading<BaziMockChartData> | null>(null);
  const [lastInput, setLastInput] = useState<BirthInput | null>(null);

  function handleSubmit(input: BirthInput) {
    setLastInput(input);
    setState('loading');
    setLoadingStep(0);

    // 极短的 Mock 延迟(仅演示状态切换,不制造 5-10 秒延迟)
    let step = 0;
    const interval = window.setInterval(() => {
      step += 1;
      if (step < LOADING_STEPS.length) {
        setLoadingStep(step);
      }
    }, 350);

    window.setTimeout(() => {
      window.clearInterval(interval);
      const mockChart = createBaziMockChart({
        birthDate: input.birthDate,
        birthTime: input.birthTime,
        birthPlace: input.birthPlace,
        gender: input.gender,
        timezone: input.timezone,
      });
      const mockReading = createBaziMockReading(mockChart.chart, mockChart.id);
      setChart(mockChart);
      setReading(mockReading);
      setState('result');
    }, 1100);
  }

  function handleReset() {
    setState('idle');
    setChart(null);
    setReading(null);
  }

  if (state === 'loading') {
    return (
      <Container size="md">
        <LoadingState label={LOADING_STEPS[loadingStep]} />
      </Container>
    );
  }

  if (state === 'result' && chart && reading) {
    return (
      <Container size="lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-heading font-semibold text-text-primary">本次探索</h2>
            <p className="mt-1 text-body-sm text-text-muted">
              {lastInput
                ? `${lastInput.birthDate} · ${lastInput.birthTime} · ${lastInput.birthPlace}`
                : ''}
              {lastInput?.gender ? ` · ${lastInput.gender === 'male' ? '男' : lastInput.gender === 'female' ? '女' : '其他'}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <MockNotice />
            <Button variant="ghost" size="sm" onClick={handleReset}>
              重新填写
            </Button>
          </div>
        </div>

        <div className="mt-6">
          <BaziChartMock chart={chart.chart} />
        </div>

        <div className="mt-8">
          <InterpretationTabs
            lightContent={
              <div className="space-y-4">
                <MockNotice message={MOCK_INTERPRETATION_NOTE} />
                {reading.interpretation?.sections.map((section) => (
                  <section key={section.key} className="rounded-xl border border-border bg-surface-raised p-5">
                    <h3 className="text-heading-sm font-semibold text-text-primary">
                      {section.title}
                    </h3>
                    <p className="mt-2 text-body text-text-secondary">{section.summary}</p>
                  </section>
                ))}
              </div>
            }
            proContent={
              <div className="space-y-4">
                <MockNotice message="专业命盘数据亦为演示占位。" />
                <section className="rounded-xl border border-border bg-surface-raised p-5">
                  <h3 className="text-heading-sm font-semibold text-text-primary">十神</h3>
                  <p className="mt-2 text-body text-text-secondary">
                    {chart.chart.shishen.join(' · ')}
                  </p>
                </section>
                <section className="rounded-xl border border-border bg-surface-raised p-5">
                  <h3 className="text-heading-sm font-semibold text-text-primary">大运</h3>
                  <p className="mt-2 text-body-sm text-text-muted">
                    大运时间轴为 Stage 1-C 占位,真实计算将在引擎接入后提供。
                  </p>
                </section>
                <section className="rounded-xl border border-border bg-surface-raised p-5">
                  <h3 className="text-heading-sm font-semibold text-text-primary">依据</h3>
                  <p className="mt-2 text-body-sm text-text-muted">
                    暂无真实规则依据。Stage 1-C 使用 Mock Data,Stage 3/4 后由真实 Calculator
                    与 Knowledge Layer 提供。
                  </p>
                </section>
              </div>
            }
          />
        </div>

        <div className="mt-10 border-t border-border pt-8">
          <FollowUpChat quickQuestions={reading.interpretation?.followUpQuestions} />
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
