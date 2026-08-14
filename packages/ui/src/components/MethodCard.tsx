import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface MethodCardProps extends HTMLAttributes<HTMLAnchorElement> {
  /** 方法名,如「大六壬」 */
  title: string;
  /** 方法体系:east / eastern 或 west / western(两种写法兼容) */
  system: 'east' | 'eastern' | 'west' | 'western';
  description: string;
  href: string;
  /** 状态徽标文本,如「探索中」 */
  status?: string;
  /** 状态徽标语气 */
  statusTone?: 'neutral' | 'seal' | 'jade' | 'midnight' | 'gold';
  disabled?: boolean;
  /** 额外内容(卡片底部区域,如适合领域/状态徽标) */
  children?: ReactNode;
}

/**
 * MethodCard — 方法入口卡片(不绑定具体命理方法,纯展示)
 * 渲染为 <a>,支持键盘/焦点,disabled 时禁用链接(aria-disabled)。
 * children 渲染于卡片底部(如状态徽标、适合领域)。
 */
export function MethodCard({
  title,
  system,
  description,
  href,
  status,
  statusTone = 'neutral',
  disabled = false,
  children,
  className,
  ...props
}: MethodCardProps) {
  return (
    <a
      href={disabled ? undefined : href}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      className={cn(
        'group relative flex h-full flex-col gap-3 overflow-hidden rounded-xl border border-border bg-surface-raised p-6 shadow-sm',
        'transition-[box-shadow,transform] duration-base ease-ink',
        'hover:-translate-y-0.5 hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
      {...props}
    >
      {/* 右上角淡墨渍(纯装饰,aria-hidden) */}
      <span
        aria-hidden="true"
        className="ink-blob pointer-events-none absolute -right-10 -top-10 h-24 w-24 opacity-70 transition-opacity duration-slow ease-ink group-hover:opacity-100"
      />
      <div className="relative flex items-center justify-between">
        <span
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-full border text-label font-bold',
            system === 'east' || system === 'eastern'
              ? 'border-seal/25 bg-seal/10 text-seal'
              : 'border-midnight/25 bg-midnight/10 text-midnight',
          )}
          aria-hidden="true"
        >
          {system === 'east' || system === 'eastern' ? '东' : '西'}
        </span>
        {status ? (
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-label',
              statusTone === 'seal' && 'bg-seal/10 text-seal',
              statusTone === 'jade' && 'bg-jade/15 text-jade-deep',
              statusTone === 'midnight' && 'bg-midnight/10 text-midnight',
              statusTone === 'gold' && 'bg-muted-gold/15 text-muted-gold',
              statusTone === 'neutral' && 'bg-border text-text-secondary',
            )}
          >
            {status}
          </span>
        ) : null}
      </div>
      <h3 className="relative font-serif text-heading-sm font-semibold text-text-primary">{title}</h3>
      <p className="relative text-body-sm text-text-muted">{description}</p>
      {children ? <div className="relative mt-auto flex flex-col gap-3">{children}</div> : null}
    </a>
  );
}
