import type { HTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export interface MethodCardProps extends HTMLAttributes<HTMLAnchorElement> {
  /** 方法名,如「大六壬」 */
  title: string;
  /** 方法体系:eastern / western */
  system: 'eastern' | 'western';
  description: string;
  href: string;
  /** 状态徽标文本,如「探索中」 */
  status?: string;
  /** 状态徽标语气 */
  statusTone?: 'neutral' | 'seal' | 'jade' | 'midnight' | 'gold';
  disabled?: boolean;
}

const SYSTEM_MARK = {
  eastern: '东',
  western: '西',
} as const;

/**
 * MethodCard — 方法入口卡片(不绑定具体命理方法,纯展示)
 * 渲染为 <a>,支持键盘/焦点,disabled 时禁用链接。
 */
export function MethodCard({
  title,
  system,
  description,
  href,
  status,
  statusTone = 'neutral',
  disabled = false,
  className,
  ...props
}: MethodCardProps) {
  return (
    <a
      href={disabled ? undefined : href}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      className={cn(
        'group flex h-full flex-col gap-3 rounded-xl border border-border bg-surface-raised p-6 shadow-sm',
        'transition-[box-shadow,transform] duration-base ease-ink',
        'hover:-translate-y-0.5 hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between">
        <span
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-lg text-label font-bold',
            system === 'eastern' ? 'bg-seal/10 text-seal' : 'bg-midnight/10 text-midnight',
          )}
          aria-hidden="true"
        >
          {SYSTEM_MARK[system]}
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
      <h3 className="text-heading-sm font-semibold text-text-primary">{title}</h3>
      <p className="text-body-sm text-text-muted">{description}</p>
    </a>
  );
}
