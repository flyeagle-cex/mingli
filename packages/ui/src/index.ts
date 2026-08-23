/**
 * @fate-platform/ui — 共享 UI 层
 * 水墨设计系统基础组件。不绑定具体命理方法。
 */

export { cn } from './lib/cn';
export type { ClassValue } from './lib/cn';

// Design Tokens
export {
  BREAKPOINTS,
  MOTION_DURATIONS,
  SPACING_SCALE,
  THEME_VARIANTS,
  TYPOGRAPHY_SCALE,
} from './tokens/tokens';
export type {
  Breakpoint,
  MotionDuration,
  SpacingScale,
  ThemeVariant,
  TypographyScale,
} from './tokens/tokens';

// Components
export { Button } from './components/Button';
export type { ButtonProps, ButtonSize, ButtonVariant } from './components/Button';

export { Card } from './components/Card';
export type { CardProps } from './components/Card';

export { Container } from './components/Container';
export type { ContainerProps } from './components/Container';

export { Section } from './components/Section';
export type { SectionProps } from './components/Section';

export { Badge } from './components/Badge';
export type { BadgeProps, BadgeTone } from './components/Badge';

export { Input } from './components/Input';
export type { InputProps } from './components/Input';

export { Select } from './components/Select';
export type { SelectOption, SelectProps } from './components/Select';

export { Textarea } from './components/Textarea';
export type { TextareaProps } from './components/Textarea';

export { Tabs } from './components/Tabs';
export type { TabItem, TabsProps } from './components/Tabs';

export { Dialog } from './components/Dialog';
export type { DialogProps } from './components/Dialog';

export { Navigation } from './components/Navigation';
export type { NavItem, NavigationProps } from './components/Navigation';

export { Footer } from './components/Footer';
export type { FooterColumn, FooterProps } from './components/Footer';

export { MethodCard } from './components/MethodCard';
export type { MethodCardProps } from './components/MethodCard';

export { LoadingState } from './components/LoadingState';
export type { LoadingStateProps } from './components/LoadingState';

export { GenerationSteps } from './components/GenerationSteps';
export type { GenerationStepsProps } from './components/GenerationSteps';

export { EmptyState } from './components/EmptyState';
export type { EmptyStateProps } from './components/EmptyState';

export { ErrorState } from './components/ErrorState';
export type { ErrorStateProps } from './components/ErrorState';
