import type { ReactNode } from 'react';
import { cn } from '@fate-platform/ui';

export interface SectionHeadingProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  className?: string;
}

/**
 * SectionHeading — 区块标题(eyebrow + title + description)
 * 用于页面各内容区块的统一标题结构。
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'max-w-2xl',
        align === 'center' && 'mx-auto text-center',
        className,
      )}
    >
      {eyebrow ? (
        <p className="flex items-center gap-2 text-label font-medium uppercase tracking-widest text-text-muted">
          <span className="inline-block h-px w-6 bg-seal/60" aria-hidden="true" />
          {eyebrow}
        </p>
      ) : null}
      <h2 className="mt-2 font-serif text-heading font-semibold text-text-primary">{title}</h2>
      {description ? (
        <p className="mt-3 text-body text-text-secondary">{description}</p>
      ) : null}
    </div>
  );
}
