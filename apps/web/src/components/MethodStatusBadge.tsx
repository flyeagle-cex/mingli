import { Badge } from '@fate-platform/ui';
import type { ProductMethodStatus } from '@/config/methods';

export interface MethodStatusBadgeProps {
  status: ProductMethodStatus;
  className?: string;
}

const STATUS_META: Record<
  ProductMethodStatus,
  { label: string; tone: 'seal' | 'jade' | 'midnight' | 'gold' | 'neutral' }
> = {
  active: { label: '可探索', tone: 'jade' },
  'coming-soon': { label: '探索中', tone: 'neutral' },
};

/**
 * MethodStatusBadge — 方法状态徽标(active / coming-soon)
 * 由 Product Config 的 status 驱动,页面不写方法名判断。
 */
export function MethodStatusBadge({ status, className }: MethodStatusBadgeProps) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone} className={className}>
      {meta.label}
    </Badge>
  );
}
