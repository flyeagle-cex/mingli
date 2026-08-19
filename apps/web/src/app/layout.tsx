import type { Metadata } from 'next';
import { Header } from '@/components/shell/Header';
import { Footer } from '@/components/shell/Footer';
import './globals.css';

/**
 * 字体策略(Stage 1-A):
 * - 使用系统字体栈(见 tokens.css --font-sans/--font-serif),零网络依赖、零授权风险。
 * - 中文显示优秀:PingFang SC / Microsoft YaHei / Noto Sans CJK(若用户系统已装)。
 * - 后续阶段如引入 Web 字体,必须确认 OFL 等公开授权,禁止不明授权字体资产入库。
 */

export const metadata: Metadata = {
  title: {
    default: 'fate-platform — 东方观命 · 西方观星',
    template: '%s | fate-platform',
  },
  description:
    '从传统术数与星辰体系中,探索另一种理解自己的方式。传统文化、历史思想与互动娱乐探索工具。',
  openGraph: {
    title: 'fate-platform — 东方观命 · 西方观星',
    description: '八字、大六壬、梅花易数、西洋占星与塔罗的传统文化探索平台。',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="theme-eastern flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-toast focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
        >
          跳到主要内容
        </a>
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
