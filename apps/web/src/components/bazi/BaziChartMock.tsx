import type { BaziChartData } from '@fate-platform/schemas';

export interface BaziChartMockProps {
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
 * BaziChartMock — 八字命盘原型(八字专属,Stage 2 视觉精修;Schema Review Gate 类型统一)
 * 四柱结构(天干在上/地支在下)+ 五行分布,遵循正式 BaziChartData 契约。
 * 日柱以朱砂淡墨强调(传统命盘习惯:日主为自我)。
 * 移动端 2×2,桌面 4 列。
 */
export function BaziChartMock({ chart, className }: BaziChartMockProps) {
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
      </div>
    </div>
  );
}