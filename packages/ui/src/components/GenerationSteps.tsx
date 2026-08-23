'use client';

import { useEffect, useState } from 'react';
import { cn } from '../lib/cn';

export interface GenerationStepsProps {
  /** 真实流程阶段(按实际 pipeline 顺序;禁止编造不存在的步骤) */
  steps: readonly string[];
  /** 阶段切换间隔(默认 2200ms;indeterminate,无百分比) */
  intervalMs?: number;
  /** 慢请求提示(超过该毫秒数后显示"仍在生成",默认 8000ms) */
  slowAfterMs?: number;
  className?: string;
}

/**
 * GenerationSteps — 生成过程阶段化加载(Stage 8-F,§43-§46)
 * - 只显示与真实 pipeline 对应的阶段名,绝不显示假百分比;
 * - 尊重 prefers-reduced-motion(tokens.css 已把 motion 时长归零,视觉上退化为静态列表);
 * - 超过 slowAfterMs 显示"仍在生成,请稍候",避免用户以为页面卡死。
 */
export function GenerationSteps({
  steps,
  intervalMs = 2200,
  slowAfterMs = 8000,
  className,
}: GenerationStepsProps) {
  const [active, setActive] = useState(0);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setActive(0);
    setSlow(false);
    const ticker = setInterval(() => {
      setActive((a) => (a + 1) % steps.length);
    }, intervalMs);
    const slowTimer = setTimeout(() => setSlow(true), slowAfterMs);
    return () => {
      clearInterval(ticker);
      clearTimeout(slowTimer);
    };
  }, [steps, intervalMs, slowAfterMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center gap-4 py-10', className)}
    >
      <span
        aria-hidden="true"
        className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-border border-t-ink"
      />
      <ol className="w-full max-w-xs space-y-2">
        {steps.map((step, i) => (
          <li
            key={step}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-1.5 text-body-sm transition-colors duration-fast ease-ink',
              i === active
                ? 'bg-seal/10 text-text-primary'
                : i < active
                  ? 'text-text-muted'
                  : 'text-text-muted/70',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'inline-block h-1.5 w-1.5 rounded-full',
                i === active ? 'bg-seal' : i < active ? 'bg-border-strong' : 'bg-border',
              )}
            />
            {step}
          </li>
        ))}
      </ol>
      <p className="text-body-sm text-text-muted" aria-live="polite">
        {slow ? '仍在生成,请稍候;复杂解读需要一些时间。' : steps[active] + '…'}
      </p>
    </div>
  );
}
