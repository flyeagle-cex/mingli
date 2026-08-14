import type { ReactNode } from 'react';
import { Container } from '@fate-platform/ui';

export interface PageHeroProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  /** 可选:hero 底部操作区 */
  actions?: ReactNode;
  /** 主题 variant(eastern/western,默认 eastern) */
  theme?: 'eastern' | 'western';
  className?: string;
}

/**
 * PageHero — 页面首屏(Hero)
 * 用于首页 / 东方大厅 / 西方大厅的统一首屏结构。
 */
export function PageHero({
  eyebrow,
  title,
  description,
  actions,
  theme = 'eastern',
  className,
}: PageHeroProps) {
  return (
    <section
      className={`${theme === 'western' ? 'theme-western' : ''} ${className ?? ''}`}
      aria-labelledby="page-hero-title"
    >
      <Container size="lg" className="py-16 md:py-24">
        <div className="max-w-2xl">
          {eyebrow ? (
            <p className="text-label font-medium uppercase tracking-widest text-text-muted">
              {eyebrow}
            </p>
          ) : null}
          <h1
            id="page-hero-title"
            className="mt-3 font-serif text-display font-semibold text-text-primary"
          >
            {title}
          </h1>
          {description ? (
            <div className="mt-4 max-w-xl text-body-lg text-text-secondary">{description}</div>
          ) : null}
          {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
      </Container>
    </section>
  );
}
