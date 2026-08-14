import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  /** 重试按钮/操作 */
  action?: ReactNode;
  className?: string;
}

/**
 * ErrorState — 错误状态(role=alert,告知用户)
 */
export function ErrorState({
  title = '出错了',
  message = '发生了一个意外错误,请稍后重试。',
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-danger/30 bg-surface px-6 py-14 text-center',
        className,
      )}
    >
      <h3 className="text-heading-sm font-semibold text-text-primary">{title}</h3>
      <p className="max-w-sm text-body-sm text-text-muted">{message}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
