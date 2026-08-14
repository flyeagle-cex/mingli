import type { InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import { cn } from '../lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** 错误提示(设置后输入框进入错误态) */
  error?: string;
  hint?: string;
}

const FIELD_CLASSES =
  'w-full h-10 rounded-lg border border-border-strong bg-surface-raised px-3 text-body text-text-primary placeholder:text-text-muted transition-colors duration-fast ease-ink focus:outline-none focus:ring-[3px] focus:ring-focus disabled:opacity-50';

/**
 * Input — 文本输入(带 label / error / hint)
 * label 通过 htmlFor 关联,错误通过 aria-describedby 关联。
 */
export function Input({
  label,
  error,
  hint,
  className,
  id,
  'aria-describedby': ariaDescribedBy,
  ...props
}: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const describedBy = [error ? `${fieldId}-error` : null, hint ? `${fieldId}-hint` : null]
    .filter(Boolean)
    .join(' ');
  const hasError = Boolean(error);

  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {label ? (
        <label htmlFor={fieldId} className="text-label font-medium text-text-secondary">
          {label}
        </label>
      ) : null}
      <input
        id={fieldId}
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy ?? (describedBy || undefined)}
        className={cn(
          FIELD_CLASSES,
          hasError && 'border-danger focus:ring-danger/40',
        )}
        {...props}
      />
      {error ? (
        <p id={`${fieldId}-error`} className="text-body-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={`${fieldId}-hint`} className="text-body-sm text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
