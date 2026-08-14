import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** 是否可交互(轻微浮起悬停) */
  interactive?: boolean;
  /** 内边距尺寸 */
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
} as const;

/**
 * Card — 基础卡片容器
 * 宣纸质感表面,克制阴影;interactive 时轻微浮起。
 */
export function Card({
  interactive = false,
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-surface-raised shadow-sm',
        'transition-[box-shadow,transform] duration-base ease-ink',
        interactive &&
          'hover:-translate-y-0.5 hover:shadow-md focus-within:ring-[3px] focus-within:ring-focus',
        PADDING_CLASSES[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
