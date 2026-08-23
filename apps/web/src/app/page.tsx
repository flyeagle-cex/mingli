import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, Container, Section } from '@fate-platform/ui';
import { PageHero } from '@/components/PageHero';
import { SectionHeading } from '@/components/SectionHeading';
import { MethodGrid } from '@/components/MethodGrid';
import { ACTIVE_METHODS, EAST_SIDE_LABEL, WEST_SIDE_LABEL } from '@/config/methods';
import { trackEvent } from '@/server/ops';

export const metadata: Metadata = {
  title: '东方观命 · 西方观星',
  alternates: { canonical: '/' },
  description:
    '从传统术数与星辰体系中,探索另一种理解自己的方式。面向年轻人的东方术数与西方占星文化探索平台。',
};

/**
 * 首页 / — 产品 Landing Page(Stage 1-B 基础版)
 *
 * 结构:Hero → 东方/西方双入口 → V1 五种探索方式 → 平台工作方式 → 文化探索声明 → Footer
 *
 * 说明:Stage 1-B 只做产品信息架构与导航,不做真实排盘/LLM;视觉强化留待 Stage 2。
 * Design System 开发预览已迁移至 /dev/design-system。
 */
export default function HomePage() {
  // Stage 8-G.20(§72):landing 漏斗事件(非阻塞;无用户数据 payload)
  trackEvent({ event: 'landing_view', userId: null, anonId: null });
  return (
    <>
      {/* Hero */}
      <PageHero
        eyebrow="文化探索平台"
        title="东方观命 · 西方观星"
        description="从传统术数与星辰体系中,探索另一种理解自己的方式。"
        actions={
          <>
            <Button href="/east" size="lg">
              探索东方
            </Button>
            <Button href="/west" variant="secondary" size="lg">
              探索西方
            </Button>
          </>
        }
      />

      {/* 东方 / 西方双入口 */}
      <Section spacing="md">
        <Container size="lg">
          <div className="grid gap-5 md:grid-cols-2">
            <Link
              href="/east"
              className="group relative overflow-hidden rounded-2xl border border-border bg-surface-raised p-8 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus"
            >
              <span
                aria-hidden="true"
                className="ink-blob pointer-events-none absolute -right-12 -top-12 h-32 w-32 opacity-70 transition-opacity duration-slow ease-ink group-hover:opacity-100"
              />
              <p className="relative flex items-center gap-2 text-label font-medium uppercase tracking-widest text-seal">
                <span className="inline-block h-px w-5 bg-seal/50" aria-hidden="true" />
                {EAST_SIDE_LABEL}
              </p>
              <p className="relative mt-3 font-serif text-heading font-semibold text-text-primary">
                观天时 · 察五行 · 推人事
              </p>
              <p className="relative mt-2 text-body-sm text-text-muted">
                八字、大六壬、梅花易数等传统术数。
              </p>
            </Link>
            <Link
              href="/west"
              className="group relative overflow-hidden rounded-2xl border border-border bg-surface-raised p-8 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus"
            >
              <span
                aria-hidden="true"
                className="ink-blob pointer-events-none absolute -right-12 -top-12 h-32 w-32 opacity-70 transition-opacity duration-slow ease-ink group-hover:opacity-100"
              />
              <p className="relative flex items-center gap-2 text-label font-medium uppercase tracking-widest text-midnight">
                <span className="inline-block h-px w-5 bg-midnight/50" aria-hidden="true" />
                {WEST_SIDE_LABEL}
              </p>
              <p className="relative mt-3 font-serif text-heading font-semibold text-text-primary">
                观星辰 · 识自我 · 察周期
              </p>
              <p className="relative mt-2 text-body-sm text-text-muted">
                西洋占星与塔罗,从星图与象征中观察自我。
              </p>
            </Link>
          </div>
        </Container>
      </Section>

      {/* V1 六种探索方式 */}
      <Section spacing="md">
        <Container size="lg">
          <SectionHeading
            eyebrow="V1 探索方式"
            title={ACTIVE_METHODS.length + ' 种探索方式'}
            description="每个体系都有独立的计算逻辑与解释框架。选择一种方式,开始你的探索。"
          />
          <div className="mt-8">
            <MethodGrid methods={ACTIVE_METHODS} />
          </div>
        </Container>
      </Section>

      {/* 平台工作方式 */}
      <Section spacing="md">
        <Container size="lg">
          <SectionHeading
            eyebrow="平台工作方式"
            title="这不是 AI 直接「算」"
            description="确定性排盘负责计算,知识库负责依据,AI 负责把传统讲明白。"
            align="center"
          />
          <ol className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { step: '01', label: '出生信息 / 问题' },
              { step: '02', label: '专业排盘引擎' },
              { step: '03', label: '结构化命盘' },
              { step: '04', label: '知识库依据' },
              { step: '05', label: 'AI 解读' },
            ].map((item) => (
              <li
                key={item.step}
                className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-5"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-seal/25 bg-seal/10 font-serif text-label font-semibold text-seal">
                  {item.step}
                </span>
                <span className="text-body-sm font-medium text-text-primary">{item.label}</span>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      {/* 文化学习入口(§89-§91) */}
      <Section spacing="md">
        <Container size="lg">
          <SectionHeading
            eyebrow="文化 · 学习"
            title="理解传统,而不只是测试"
            description="从术语到结构:平台审校过的知识条目,解释为什么这样排、规则是什么。"
          />
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Link href="/learn" className="group rounded-xl border border-border bg-surface-raised p-5 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus">
              <p className="font-serif text-heading-sm font-semibold text-text-primary">术语与结构</p>
              <p className="mt-2 text-body-sm text-text-muted">四柱、十神、四课、三传、宫位、相位 —— 已审校条目索引。</p>
            </Link>
            <Link href="/method/bazi" className="group rounded-xl border border-border bg-surface-raised p-5 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus">
              <p className="font-serif text-heading-sm font-semibold text-text-primary">学习阅读模式</p>
              <p className="mt-2 text-body-sm text-text-muted">生成盘面后选择「学习」,解读围绕术语与「为什么这样排」展开。</p>
            </Link>
            <Link href="/about" className="group rounded-xl border border-border bg-surface-raised p-5 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus">
              <p className="font-serif text-heading-sm font-semibold text-text-primary">平台原则</p>
              <p className="mt-2 text-body-sm text-text-muted">确定性排盘 + 审校知识 + AI 解释;内容仅作文化探索参考。</p>
            </Link>
          </div>
        </Container>
      </Section>

      {/* 文化探索声明(克制,§27) */}
      <Section spacing="md">
        <Container size="md" className="text-center">
          <p className="mx-auto max-w-lg text-body-sm text-text-muted">
            本站内容仅用于文化探索与娱乐参考,不代替医学、法律、财务等专业意见。
            请将结果视为一种观察角度,而非确定性的命运判断。
          </p>
        </Container>
      </Section>
    </>
  );
}
