import type { ReactNode, TextareaHTMLAttributes } from 'react';
import { useId } from 'react';
import { cn } from '../lib/cn';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

/**
 * Textarea — 多行文本输入(带 label / error / hint)
 */
export function Textarea({ label, error, hint, className, id, ...props }: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {label ? (
        <label htmlFor={fieldId} className="text-label font-medium text-text-secondary">
          {label}
        </label>
      ) : null}
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error) || undefined}
        className="w-full rounded-lg border border-border-strong bg-surface-raised px-3 py-2.5 text-body text-text-primary transition-colors duration-fast ease-ink focus:outline-none focus:ring-[3px] focus:ring-focus disabled:opacity-50"
        {...props}
      />
      {error ? (
        <p className="text-body-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {hint ? <p className="text-body-sm text-text-muted">{hint}</p> : null}
    </div>
  );
}
