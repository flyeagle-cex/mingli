import { MethodCard } from '@fate-platform/ui';
import { MethodStatusBadge } from './MethodStatusBadge';
import type { ProductMethod } from '@/config/methods';

export interface MethodGridProps {
  /** 方法列表(只读;const 数组/查询结果均可传入) */
  methods: readonly ProductMethod[];
  /** active 方法的目标路径(默认 /method/[slug]) */
  baseHref?: string;
  className?: string;
}

/**
 * MethodGrid — 方法卡片网格
 * 根据 method.publicStatus 决定:
 * - production/beta → 链接到 /method/[slug]
 * - coming-soon → disabled(无链接,aria-disabled)
 * - hidden → 不渲染
 * 状态徽标与适合领域由 Product Config 驱动,页面不写方法名判断。
 */
export function MethodGrid({ methods, baseHref = '/method', className }: MethodGridProps) {
  return (
    <div className={`grid gap-5 sm:grid-cols-2 ${className ?? ''}`}>
      {methods.filter((m) => m.publicStatus !== 'hidden').map((method) => {
        const active = method.publicStatus === 'production' || method.publicStatus === 'beta';
        return (
          <MethodCard
            key={method.id}
            title={method.name}
            system={method.side}
            description={method.tagline}
            href={active ? `${baseHref}/${method.slug}` : '#'}
            disabled={!active}
            aria-label={active ? method.name : `${method.name}(探索中)`}
            status={undefined}
            className="h-full"
          >
            <MethodStatusBadge status={method.publicStatus} />
            {method.suitableFor.length > 0 ? (
              <p className="text-body-sm text-text-muted">
                适合:{method.suitableFor.join(' · ')}
              </p>
            ) : null}
            {method.inputLabel ? (
              <p className="text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">需要:</span>
                {' '}{method.inputLabel}
              </p>
            ) : null}
            {method.resultContains && method.resultContains.length > 0 ? (
              <p className="text-body-sm text-text-muted">
                <span className="font-medium text-text-secondary">结果包含:</span>
                {' '}{method.resultContains.join(' · ')}
              </p>
            ) : null}
          </MethodCard>
        );
      })}
    </div>
  );
}