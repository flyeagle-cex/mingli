import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonBaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = ButtonBaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonBaseProps>;

type ButtonAsAnchor = ButtonBaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof ButtonBaseProps> & {
    href: string;
  };

export type ButtonProps = ButtonAsButton | ButtonAsAnchor;

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper hover:bg-ink-soft',
  secondary: 'border border-border-strong bg-transparent text-text-primary hover:bg-border',
  ghost: 'bg-transparent text-text-secondary hover:bg-border',
  danger: 'bg-seal text-text-on-accent hover:opacity-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-body-sm rounded-md',
  md: 'h-10 px-5 text-body rounded-lg',
  lg: 'h-12 px-7 text-body-lg rounded-lg',
};

/**
 * Button — 水墨风格按钮/链接按钮
 * 有 href 时渲染 <a>,否则渲染 <button>。键盘与焦点无障碍原生支持。
 */
export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'md', className, children } = props;

  const classes = cn(
    'inline-flex select-none items-center justify-center gap-2 font-medium',
    'transition-[background-color,border-color,opacity,transform] duration-base ease-ink',
    'active:translate-y-px disabled:pointer-events-none disabled:opacity-50',
    'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );

  if ('href' in props && props.href !== undefined) {
    const { href, children: _c, ...rest } = props as ButtonAsAnchor;
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    );
  }

  const { type = 'button', children: _c, ...rest } = props as ButtonAsButton;
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
