import { Badge } from '@fate-platform/ui';
import type { MethodPublicStatus } from '@/config/methods';

export interface MethodStatusBadgeProps {
  status: MethodPublicStatus;
  className?: string;
}

const STATUS_META: Record<
  MethodPublicStatus,
  { label: string; tone: 'seal' | 'jade' | 'midnight' | 'gold' | 'neutral' }
> = {
  production: { label: '立即体验', tone: 'jade' },
  beta: { label: 'Beta 可体验', tone: 'gold' },
  'coming-soon': { label: '功能探索中', tone: 'neutral' },
  hidden: { label: '', tone: 'neutral' },
};

/**
 * MethodStatusBadge — 方法状态徽标(production/beta/coming-soon/hidden;§26)
 * 由 Product Config 的 publicStatus 驱动,页面不写方法名判断。
 */
export function MethodStatusBadge({ status, className }: MethodStatusBadgeProps) {
  const meta = STATUS_META[status];
  if (!meta.label) return null;
  return (
    <Badge tone={meta.tone} className={className}>
      {meta.label}
    </Badge>
  );
}