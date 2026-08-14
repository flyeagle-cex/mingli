import type { ReactNode } from 'react';
import { Container } from '@fate-platform/ui';
import { InkWashBackground } from '@/components/decor/InkWashBackground';

export interface PageHeroProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  /** 可选:hero 底部操作区 */
  actions?: ReactNode;
  /** 主题 variant(eastern/western,默认 eastern) */
  theme?: 'eastern' | 'western';
  /** 是否显示水墨装饰背景与底部墨线(默认 true,全站统一) */
  decor?: boolean;
  className?: string;
}

/**
 * PageHero — 页面首屏(Hero)
 * 用于首页 / 东方大厅 / 西方大厅的统一首屏结构。
 * Stage 2:叠加远山/星野水墨背景 + 底部笔锋墨线(纯 CSS/SVG,aria-hidden)。
 */
export function PageHero({
  eyebrow,
  title,
  description,
  actions,
  theme = 'eastern',
  decor = true,
  className,
}: PageHeroProps) {
  return (
    <section
      className={`${theme === 'western' ? 'theme-western' : ''} relative overflow-hidden ${className ?? ''}`}
      aria-labelledby="page-hero-title"
    >
      {decor ? <InkWashBackground variant={theme === 'western' ? 'western' : 'eastern'} /> : null}

      <Container size="lg" className="relative py-16 md:py-24">
        <div className="max-w-2xl">
          {eyebrow ? (
            <p className="text-label font-medium uppercase tracking-widest text-text-muted">
              {eyebrow}
            </p>
          ) : null}
          <h1
            id="page-hero-title"
            className="animate-fade-up mt-3 font-serif text-display font-semibold text-text-primary"
          >
            {title}
          </h1>
          {description ? (
            <div className="mt-4 max-w-xl text-body-lg text-text-secondary">{description}</div>
          ) : null}
          {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
      </Container>

      {/* 底部笔锋墨线(纯装饰) */}
      {decor ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0" aria-hidden="true">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="ink-divider" />
          </div>
        </div>
      ) : null}
    </section>
  );
}
