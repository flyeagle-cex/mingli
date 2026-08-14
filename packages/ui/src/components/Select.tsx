import type { ReactNode, SelectHTMLAttributes } from 'react';
import { useId } from 'react';
import { cn } from '../lib/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
}

/**
 * Select — 原生 <select> 下拉(无障碍最佳实践:原生控件)
 * 支持 placeholder(disabled option)与 label/error/hint。
 */
export function Select({
  label,
  error,
  hint,
  options,
  placeholder,
  className,
  id,
  ...props
}: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {label ? (
        <label htmlFor={fieldId} className="text-label font-medium text-text-secondary">
          {label}
        </label>
      ) : null}
      <select
        id={fieldId}
        aria-invalid={Boolean(error) || undefined}
        className="h-10 w-full appearance-none rounded-lg border border-border-strong bg-surface-raised px-3 pr-8 text-body text-text-primary transition-colors duration-fast ease-ink focus:outline-none focus:ring-[3px] focus:ring-focus disabled:opacity-50"
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-body-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {hint ? <p className="text-body-sm text-text-muted">{hint}</p> : null}
    </div>
  );
}
