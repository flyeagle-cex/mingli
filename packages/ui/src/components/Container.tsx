import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  /** 最大宽度档位 */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** 语义元素(默认 div) */
  as?: ElementType;
  children: ReactNode;
}

const SIZE_CLASSES = {
  sm: 'max-w-2xl',
  md: 'max-w-4xl',
  lg: 'max-w-6xl',
  xl: 'max-w-7xl',
  full: 'max-w-none',
} as const;

/**
 * Container — 居中内容容器
 * 响应式内边距,防止横向溢出。
 */
export function Container({
  size = 'lg',
  as: Tag = 'div',
  className,
  children,
  ...props
}: ContainerProps) {
  return (
    <Tag
      className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', SIZE_CLASSES[size], className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
