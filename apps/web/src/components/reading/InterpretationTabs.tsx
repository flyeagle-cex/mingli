import type { ReactNode } from 'react';
import { Tabs } from '@fate-platform/ui';

export interface InterpretationTabsProps {
  /** 轻解读内容 */
  lightContent: ReactNode;
  /** 专业命盘内容 */
  proContent: ReactNode;
  className?: string;
}

/**
 * InterpretationTabs — 解读模式切换(轻解读 / 专业命盘)
 * 复用 Stage 1-A 的 Tabs 组件(ARIA tabs pattern),不重复实现。
 */
export function InterpretationTabs({
  lightContent,
  proContent,
  className,
}: InterpretationTabsProps) {
  return (
    <Tabs
      aria-label="解读模式"
      defaultValue="light"
      className={className}
      items={[
        {
          value: 'light',
          label: '轻解读',
          content: lightContent,
        },
        {
          value: 'pro',
          label: '专业命盘',
          content: proContent,
        },
      ]}
    />
  );
}
