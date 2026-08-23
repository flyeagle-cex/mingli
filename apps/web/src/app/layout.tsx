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
  // Stage 8-G(§30/§36):metadataBase → canonical/OG 输出绝对 URL(生产以 APP_URL 为准)
  metadataBase: new URL(process.env.APP_URL ?? 'http://localhost:3199'),
  title: {
    default: 'fate-platform — 东方观命 · 西方观星',
    template: '%s | fate-platform',
  },
  description:
    '从传统术数与星辰体系中,探索另一种理解自己的方式。传统文化、历史思想与互动娱乐探索工具。',
  openGraph: {
    title: 'fate-platform — 东方观命 · 西方观星',
    description: '八字、大六壬、梅花易数、西洋占星与塔罗的传统文化探索平台:确定性排盘 + 人工审校知识 + AI 解释。',
    type: 'website',
    siteName: 'fate-platform',
    locale: 'zh_CN',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Stage 8-G.10(§39/§147):WebSite JSON-LD(安全序列化,无用户数据)
  const websiteJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'fate-platform',
    alternateName: '东方观命 · 西方观星',
    description: '从传统术数与星辰体系中探索另一种理解自己的方式。传统文化、历史思想与互动娱乐探索工具。',
    inLanguage: 'zh-CN',
  });
  return (
    <html lang="zh-CN">
      <body className="theme-eastern flex min-h-screen flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: websiteJsonLd }} />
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
