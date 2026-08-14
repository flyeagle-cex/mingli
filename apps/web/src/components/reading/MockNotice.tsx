import { cn } from '@fate-platform/ui';

export interface MockNoticeProps {
  message?: string;
  className?: string;
}

/**
 * MockNotice — 演示模式提示
 * 醒目标记 Mock Prototype,防止用户误认为真实命理计算结果。
 */
export function MockNotice({
  message = '演示数据 · 非真实排盘',
  className,
}: MockNoticeProps) {
  return (
    <p
      role="note"
      className={cn(
        'rounded-lg border border-dashed border-muted-gold bg-muted-gold/10 px-4 py-2.5 text-body-sm font-medium text-text-secondary',
        className,
      )}
    >
      {message}
    </p>
  );
}
