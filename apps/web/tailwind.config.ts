import type { Config } from 'tailwindcss';

/**
 * Tailwind 配置 — 仅映射 Design Tokens(CSS 变量),组件不硬编码颜色。
 * Token 定义见 packages/ui/src/tokens/tokens.css 与 tokens.ts。
 */
const config: Config = {
  darkMode: ['class'],
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // 基础品牌
        paper: 'var(--color-paper)',
        ink: 'var(--color-ink)',
        'ink-soft': 'var(--color-ink-soft)',
        mist: 'var(--color-mist)',
        'mist-deep': 'var(--color-mist-deep)',
        seal: 'var(--color-seal)',
        jade: 'var(--color-jade)',
        'jade-deep': 'var(--color-jade-deep)',
        // 西方 variant
        midnight: 'var(--color-midnight)',
        'star-silver': 'var(--color-star-silver)',
        'muted-gold': 'var(--color-muted-gold)',
        // 语义
        surface: 'var(--color-surface)',
        'surface-raised': 'var(--color-surface-raised)',
        border: 'var(--color-border)',
        'border-strong': 'var(--color-border-strong)',
        'text-primary': 'var(--color-text-primary)',
        'text-secondary': 'var(--color-text-secondary)',
        'text-muted': 'var(--color-text-muted)',
        'text-on-accent': 'var(--color-text-on-accent)',
        focus: 'var(--color-focus)',
        danger: 'var(--color-danger)',
        success: 'var(--color-success)',
        // 水墨扩展(Stage 2)
        'paper-deep': 'var(--color-paper-deep)',
        'ink-wash-1': 'var(--color-ink-wash-1)',
        'ink-wash-2': 'var(--color-ink-wash-2)',
        'ink-wash-3': 'var(--color-ink-wash-3)',
        'ink-wash-4': 'var(--color-ink-wash-4)',
        'seal-deep': 'var(--color-seal-deep)',
        'gold-soft': 'var(--color-gold-soft)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        serif: ['var(--font-serif)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
      },
      fontSize: {
        display: ['var(--font-size-display)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-sm': ['var(--font-size-display-sm)', { lineHeight: '1.15', letterSpacing: '-0.015em' }],
        heading: ['var(--font-size-heading)', { lineHeight: '1.25', letterSpacing: '-0.01em' }],
        'heading-sm': ['var(--font-size-heading-sm)', { lineHeight: '1.3' }],
        body: ['var(--font-size-body)', { lineHeight: '1.7' }],
        'body-lg': ['var(--font-size-body-lg)', { lineHeight: '1.7' }],
        'body-sm': ['var(--font-size-body-sm)', { lineHeight: '1.6' }],
        caption: ['var(--font-size-caption)', { lineHeight: '1.5' }],
        label: ['var(--font-size-label)', { lineHeight: '1.4', letterSpacing: '0.08em' }],
      },
      spacing: {
        '0.5': 'var(--space-0-5)',
        '1': 'var(--space-1)',
        '1.5': 'var(--space-1-5)',
        '2': 'var(--space-2)',
        '3': 'var(--space-3)',
        '4': 'var(--space-4)',
        '5': 'var(--space-5)',
        '6': 'var(--space-6)',
        '8': 'var(--space-8)',
        '10': 'var(--space-10)',
        '12': 'var(--space-12)',
        '16': 'var(--space-16)',
        '20': 'var(--space-20)',
        '24': 'var(--space-24)',
        '32': 'var(--space-32)',
      },
      borderRadius: {
        none: '0',
        sm: 'var(--radius-sm)',
        DEFAULT: 'var(--radius-md)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        full: '9999px',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        DEFAULT: 'var(--shadow-md)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        'focus-ring': 'var(--shadow-focus-ring)',
      },
      zIndex: {
        base: 'var(--z-base)',
        sticky: 'var(--z-sticky)',
        dropdown: 'var(--z-dropdown)',
        overlay: 'var(--z-overlay)',
        modal: 'var(--z-modal)',
        toast: 'var(--z-toast)',
      },
      screens: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px',
      },
      transitionDuration: {
        fast: 'var(--motion-fast)',
        base: 'var(--motion-base)',
        slow: 'var(--motion-slow)',
        ambient: 'var(--motion-ambient)',
      },
      transitionTimingFunction: {
        ink: 'var(--ease-ink)',
        'star': 'var(--ease-star)',
        brush: 'var(--ease-brush)',
      },
      keyframes: {
        'ink-drift': {
          '0%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '50%': { transform: 'translate3d(2%, -1.5%, 0) scale(1.03)' },
          '100%': { transform: 'translate3d(-1.5%, 1%, 0) scale(0.98)' },
        },
      },
      animation: {
        'ink-drift': 'ink-drift var(--motion-ambient) var(--ease-ink) infinite alternate',
      },
    },
  },
  plugins: [],
};

export default config;
