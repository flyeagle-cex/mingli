'use client';

import type { ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import { cn } from '../lib/cn';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Dialog — 模态对话框
 * - ESC 关闭
 * - 点击遮罩关闭
 * - focus 移入对话框,关闭后归还焦点
 * - aria-modal + role=dialog
 * - 仅挂载时渲染(open=true 时渲染)
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: DialogProps) {
  const autoId = useId();
  const baseId = autoId.replace(/[:]/g, '-');
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    restoreRef.current = document.activeElement as HTMLElement | null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    panelRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onOpenChange(false);
      }
    }

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
      restoreRef.current?.focus();
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center p-4"
      role="presentation"
    >
      {/* 遮罩 */}
      <div
        className="absolute inset-0 bg-ink/40"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      {/* 面板 */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${baseId}-title`}
        aria-describedby={description ? `${baseId}-desc` : undefined}
        tabIndex={-1}
        className={cn(
          'relative w-full max-w-lg rounded-2xl border border-border bg-surface-raised p-6 shadow-lg',
          'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus',
          className,
        )}
      >
        <h2 id={`${baseId}-title`} className="text-heading font-semibold text-text-primary">
          {title}
        </h2>
        {description ? (
          <p id={`${baseId}-desc`} className="mt-2 text-body-sm text-text-muted">
            {description}
          </p>
        ) : null}
        <div className="mt-4">{children}</div>
        {footer ? <div className="mt-6 flex justify-end gap-3">{footer}</div> : null}
      </div>
    </div>
  );
}
