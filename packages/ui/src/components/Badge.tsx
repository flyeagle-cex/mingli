import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export type BadgeTone = 'neutral' | 'seal' | 'jade' | 'midnight' | 'gold';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-border text-text-secondary',
  seal: 'bg-seal/10 text-seal',
  jade: 'bg-jade/15 text-jade-deep',
  midnight: 'bg-midnight/10 text-midnight',
  gold: 'bg-muted-gold/15 text-muted-gold',
};

/**
 * Badge — 小标签(状态/分类/阶段)
 * 使用 <span>,纯展示,交互由外层负责。
 */
export function Badge({ tone = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label font-medium',
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
