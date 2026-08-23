import { Footer as UiFooter } from '@fate-platform/ui';

const FOOTER_COLUMNS = [
  {
    title: '探索',
    links: [
      { href: '/east', label: '东方 · 术数' },
      { href: '/west', label: '西方 · 星辰' },
    ],
  },
  {
    title: '平台',
    links: [
      { href: '/about', label: '关于平台' },
      { href: '/about#disclaimer', label: '使用声明' },
      { href: '/privacy', label: '隐私说明' },
      { href: '/terms', label: '使用条款' },
    ],
  },
  {
    title: '学习',
    links: [
      { href: '/learn', label: '学习中心' },
      { href: '/learn/glossary', label: '术语表' },
    ],
  },
];

/**
 * Footer — 应用页脚(Site Shell)
 */
export function Footer() {
  return (
    <UiFooter
      brand="fate-platform"
      tagline="东方观命 · 西方观星 — 传统术数与星象文化的数字化探索平台。"
      columns={FOOTER_COLUMNS}
      legal={
        <p>
          本站内容仅用于文化探索与娱乐参考,不代替医学、法律、财务等专业意见。
          © 2026 fate-platform
        </p>
      }
    />
  );
}
