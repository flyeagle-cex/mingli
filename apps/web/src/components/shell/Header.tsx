'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Container, Navigation } from '@fate-platform/ui';

const NAV_ITEMS = [
  { href: '/', label: '首页' },
  { href: '/east', label: '东方' },
  { href: '/west', label: '西方' },
  { href: '/learn', label: '文化' },
  { href: '/about', label: '关于' },
];

/**
 * Header — 应用头部(Site Shell)
 * 移动端:品牌 + 横向滚动导航;桌面:完整导航。
 */
export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-sticky border-b border-border bg-surface/90 backdrop-blur-sm">
      <Container size="xl" className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus"
          aria-label="fate-platform 首页"
        >
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-seal/30 bg-seal/10 font-serif text-label font-bold text-seal-deep"
            aria-hidden="true"
          >
            命
          </span>
          <span className="font-serif text-body font-semibold text-text-primary">fate-platform</span>
        </Link>
        <div className="flex items-center gap-3">
          <Navigation items={NAV_ITEMS} currentHref={pathname} aria-label="主导航" />
          <Link href="/account" className="rounded-lg px-2 py-1 text-body-sm text-text-secondary hover:text-text-primary">账户</Link>
        </div>
      </Container>
    </header>
  );
}
