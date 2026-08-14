import type { BaziMockChartData } from '@/mocks/bazi/bazi-mock-chart';

export interface BaziChartMockProps {
  chart: BaziMockChartData;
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
 * BaziChartMock — 八字命盘原型(八字专属)
 * 四柱结构 + 五行分布,全部 MOCK 占位。
 * 移动端 2×2,桌面 4 列。
 */
export function BaziChartMock({ chart, className }: BaziChartMockProps) {
  return (
    <div className={className}>
      {/* 四柱 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PILLAR_LABELS.map(({ key, label }) => {
          const pillar = chart.pillars[key];
          return (
            <div
              key={key}
              className="rounded-xl border border-border bg-surface-raised p-4 text-center"
            >
              <p className="text-label font-medium uppercase tracking-widest text-text-muted">
                {label}
              </p>
              <p className="mt-3 font-serif text-heading font-semibold text-text-primary">
                {pillar.stem}
              </p>
              <p className="mt-1 font-serif text-heading font-semibold text-text-primary">
                {pillar.branch}
              </p>
            </div>
          );
        })}
      </div>

      {/* 五行分布(占位) */}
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
                {chart.wuxing[key]}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
