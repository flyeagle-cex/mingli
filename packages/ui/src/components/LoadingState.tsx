import { cn } from '../lib/cn';

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

/**
 * LoadingState — 加载状态(水墨风格,克制动画)
 * 尊重 prefers-reduced-motion(tokens.css 将动画时长置 0)。
 */
export function LoadingState({ label = '正在加载', className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center gap-3 py-12', className)}
    >
      <span
        className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-border border-t-ink"
        aria-hidden="true"
      />
      <p className="text-body-sm text-text-muted">{label}</p>
      <span className="sr-only">{label}</span>
    </div>
  );
}
