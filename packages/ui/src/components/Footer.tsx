import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface FooterColumn {
  title: string;
  links: Array<{ href: string; label: string }>;
}

export interface FooterProps {
  brand?: string;
  tagline?: string;
  columns?: FooterColumn[];
  legal?: ReactNode;
  className?: string;
}

/**
 * Footer — 页脚
 * 语义:footer,内容三栏(品牌/链接),响应式折叠。
 */
export function Footer({
  brand = 'fate-platform',
  tagline,
  columns = [],
  legal,
  className,
}: FooterProps) {
  return (
    <footer className={cn('border-t border-border bg-surface', className)}>
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-[1.5fr_repeat(auto-fit,minmax(10rem,1fr))]">
          <div>
            <p className="flex items-center gap-2 font-serif text-heading font-semibold text-text-primary">
              {brand}
              <span className="inline-block h-2 w-2 rounded-full bg-seal/70" aria-hidden="true" />
            </p>
            {tagline ? (
              <p className="mt-2 max-w-sm text-body-sm text-text-muted">{tagline}</p>
            ) : null}
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-label font-medium text-text-secondary">{col.title}</p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="text-body-sm text-text-muted transition-colors duration-fast ease-ink hover:text-text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus rounded-sm"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        {legal ? (
          <div className="mt-8 border-t border-border pt-6 text-caption text-text-muted">
            {legal}
          </div>
        ) : null}
      </div>
    </footer>
  );
}
