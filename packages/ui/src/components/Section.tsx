import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  /** 语义元素(默认 section) */
  as?: ElementType;
  /** 垂直间距档位 */
  spacing?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const SPACING_CLASSES = {
  sm: 'py-8 md:py-12',
  md: 'py-12 md:py-20',
  lg: 'py-16 md:py-28',
} as const;

/**
 * Section — 页面区块容器(语义 section,标题层级由调用方负责)
 */
export function Section({
  as: Tag = 'section',
  spacing = 'md',
  className,
  children,
  ...props
}: SectionProps) {
  return (
    <Tag className={cn(SPACING_CLASSES[spacing], className)} {...props}>
      {children}
    </Tag>
  );
}
