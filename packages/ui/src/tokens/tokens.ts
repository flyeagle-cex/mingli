/**
 * Design Tokens — TS 类型与常量(与 tokens.css 同步)
 * 供 JS/TS 逻辑(如样式计算、Storybook 元数据)引用。
 */

export type ThemeVariant = 'eastern' | 'western';

export const THEME_VARIANTS: ThemeVariant[] = ['eastern', 'western'];

export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export type Breakpoint = keyof typeof BREAKPOINTS;

export const TYPOGRAPHY_SCALE = [
  'display',
  'display-sm',
  'heading',
  'heading-sm',
  'body-lg',
  'body',
  'body-sm',
  'caption',
  'label',
] as const;

export type TypographyScale = (typeof TYPOGRAPHY_SCALE)[number];

export const SPACING_SCALE = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32] as const;

export type SpacingScale = (typeof SPACING_SCALE)[number];

export const MOTION_DURATIONS = {
  fast: 150,
  base: 260,
  slow: 700,
  ambient: 9000,
} as const;

export type MotionDuration = keyof typeof MOTION_DURATIONS;
