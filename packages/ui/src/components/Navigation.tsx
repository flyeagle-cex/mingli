import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface NavItem {
  href: string;
  label: string;
  active?: boolean;
  disabled?: boolean;
}

export interface NavigationProps {
  items: NavItem[];
  /** 当前激活 href(优先于 item.active) */
  currentHref?: string;
  className?: string;
  'aria-label'?: string;
}

/**
 * Navigation — 水平导航(链接列表)
 * 语义:nav > ul > li > a,移动端允许横向滚动,避免换行溢出。
 */
export function Navigation({
  items,
  currentHref,
  className,
  'aria-label': ariaLabel = '主导航',
}: NavigationProps) {
  return (
    <nav aria-label={ariaLabel} className={cn('w-full', className)}>
      <ul className="flex items-center gap-1 overflow-x-auto">
        {items.map((item) => {
          const isActive = item.active ?? (currentHref !== undefined && item.href === currentHref);
          return (
            <li key={item.href} className="shrink-0">
              <a
                href={item.disabled ? undefined : item.href}
                aria-current={isActive ? 'page' : undefined}
                aria-disabled={item.disabled || undefined}
                tabIndex={item.disabled ? -1 : 0}
                className={cn(
                  'inline-flex h-10 items-center rounded-lg px-3 text-body-sm font-medium transition-colors duration-fast ease-ink',
                  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus',
                  isActive
                    ? 'bg-border text-text-primary'
                    : 'text-text-secondary hover:bg-border hover:text-text-primary',
                  item.disabled && 'pointer-events-none opacity-40',
                )}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
