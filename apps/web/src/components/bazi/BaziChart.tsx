import type { BaziChartData } from '@fate-platform/schemas';

export interface BaziChartProps {
  chart: BaziChartData;
  className?: string;
}

const PILLAR_LABELS = [
  { key: 'year', label: '年柱' },
  { key: 'month', label: '月柱' },
  { key: 'day', label: '日柱' },
  { key: 'hour', label: '时柱' },
] as const;

const WUXING_LABELS = [
  { key: 'wood', label: '木' },
  { key: 'fire', label: '火' },
  { key: 'earth', label: '土' },
  { key: 'metal', label: '金' },
  { key: 'water', label: '水' },
] as const;

/**
 * BaziChart — 八字命盘(四柱 + 五行分布)
 * 同时渲染 Real / Mock 两种 Provider 的数据(均为正式 BaziChartData 结构):
 * - Real:真实 Calculator 输出(排盘引擎 Beta);
 * - Mock:占位数据(由外围 Mock 标记/提示区分,本组件不伪造真实感)。
 * 日柱以朱砂淡墨强调(传统命盘习惯:日主为自我)。移动端 2×2,桌面 4 列。
 */
export function BaziChart({ chart, className }: BaziChartProps) {
  return (
    <div className={className}>
      {/* 四柱 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PILLAR_LABELS.map(({ key, label }) => {
          const pillar = chart.fourPillars[key];
          const isDay = key === 'day';
          return (
            <div
              key={key}
              className={`relative overflow-hidden rounded-xl border p-4 text-center ${
                isDay
                  ? 'border-seal/35 bg-seal/5 shadow-sm'
                  : 'border-border bg-surface-raised'
              }`}
            >
              <span
                aria-hidden="true"
                className={`ink-blob pointer-events-none absolute -right-8 -top-8 h-16 w-16 opacity-60 ${
                  isDay ? '' : 'opacity-40'
                }`}
              />
              <p className="relative text-label font-medium tracking-widest text-text-muted">
                {label}
                {isDay ? (
                  <span className="ml-1.5 rounded-full bg-seal/15 px-1.5 py-0.5 text-label text-seal">
                    日主
                  </span>
                ) : null}
              </p>
              <p className="relative mt-4 border-t border-border-strong/50 pt-3 font-serif text-heading font-semibold text-text-primary">
                {pillar.stem}
              </p>
              <p className="relative mt-1 font-serif text-heading font-semibold text-text-primary">
                {pillar.branch}
              </p>
            </div>
          );
        })}
      </div>

      {/* 五行分布(fiveElements 可选;未提供时显示占位符) */}
      <div className="mt-6">
        <p className="text-label font-medium text-text-secondary">五行分布</p>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {WUXING_LABELS.map(({ key, label }) => (
            <li
              key={key}
              className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"
            >
              <span className="text-body-sm text-text-muted">{label}</span>
              <span className="ml-2 text-body-sm font-medium text-text-primary">
                {chart.fiveElements?.distribution[key] ?? '—'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-caption text-text-muted">
          五行分布为四柱八字显式干支计数(天干×4 + 地支本气×4)。
        </p>
      </div>
    </div>
  );
}
