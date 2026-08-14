'use client';

import type { ReactNode } from 'react';
import { useId, useRef, useState as useReactState } from 'react';
import { cn } from '../lib/cn';

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  'aria-label'?: string;
}

/**
 * Tabs — 标签页(ARIA tabs pattern)
 * 支持方向键切换、Home/End、tabindex roving。
 * 受控/非受控均可。
 */
export function Tabs({
  items,
  value,
  defaultValue,
  onValueChange,
  className,
  'aria-label': ariaLabel = '标签页',
}: TabsProps) {
  const autoId = useId();
  const baseId = autoId.replace(/[:]/g, '-');
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useUncontrolled(defaultValue ?? items[0]?.value ?? '');
  const activeValue = (isControlled ? value : internalValue) ?? '';
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function select(next: string) {
    if (isControlled) {
      onValueChange?.(next);
    } else {
      setInternalValue(next);
      onValueChange?.(next);
    }
  }

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const enabled = items.map((item, i) => (item.disabled ? -1 : i)).filter((i) => i >= 0);
    const current = enabled.indexOf(index);
    let next = -1;
    switch (e.key) {
      case 'ArrowRight':
        next = enabled[(current + 1) % enabled.length];
        break;
      case 'ArrowLeft':
        next = enabled[(current - 1 + enabled.length) % enabled.length];
        break;
      case 'Home':
        next = enabled[0];
        break;
      case 'End':
        next = enabled[enabled.length - 1];
        break;
      default:
        return;
    }
    e.preventDefault();
    tabRefs.current[next]?.focus();
    select(items[next].value);
  }

  const activeIndex = items.findIndex((item) => item.value === activeValue);

  return (
    <div className={cn('w-full', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-surface p-1"
      >
        {items.map((item, index) => {
          const selected = item.value === activeValue;
          return (
            <button
              key={item.value}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              role="tab"
              id={`${baseId}-tab-${item.value}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${item.value}`}
              tabIndex={selected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => select(item.value)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={cn(
                'whitespace-nowrap rounded-md px-4 py-2 text-body-sm font-medium transition-colors duration-fast ease-ink',
                'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus',
                selected
                  ? 'bg-ink text-paper'
                  : 'text-text-secondary hover:bg-border disabled:opacity-40',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-panel-${activeValue}`}
        aria-labelledby={`${baseId}-tab-${activeValue}`}
        tabIndex={0}
        className="mt-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus rounded-lg"
      >
        {items[activeIndex]?.content ?? null}
      </div>
    </div>
  );
}

function useUncontrolled(initial: string): [string, (v: string) => void] {
  const ref = useRef(initial);
  const [state, setState] = useReactState(initial);
  return [state, (v) => { ref.current = v; setState(v); }];
}
