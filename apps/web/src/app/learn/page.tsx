import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@fate-platform/ui';
import { PageHero } from '@/components/PageHero';
import { LEARN_METHODS, listKnowledgeEntries } from '@/server/knowledge-index';
import { getProductMethod } from '@/config/methods';

export const metadata: Metadata = {
  title: '文化 · 学习中心',
  alternates: { canonical: '/learn' },
  description: '从术语到结构,理解八字、大六壬、梅花易数、西洋占星与塔罗如何组织时间、人格与选择;全部内容经人工审校。',
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * /learn — 学习中心(Stage 8-G.2,§14)
 * 入口:5 个方法学习中心 + 术语表;内容全部来自仓库已审校知识条目(§11 来源纪律)。
 */
export default async function LearnPage() {
  const entries = listKnowledgeEntries();
  const byMethod = new Map<string, typeof entries>();
  for (const m of LEARN_METHODS) byMethod.set(m.id, entries.filter((e) => e.method === m.id));

  return (
    <>
      <PageHero
        eyebrow="文化 · 学习中心"
        title="理解传统,而不只是测试"
        description="从术语到结构:平台审校过的知识条目,解释为什么这样排、规则是什么。每条解读的「为什么这么说」与「学习」阅读模式会结合你的盘面引用这些依据。"
      />
      <Section spacing="md">
        <Container size="lg">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {LEARN_METHODS.map((m) => {
              const list = byMethod.get(m.id) ?? [];
              const product = getProductMethod(m.id);
              return (
                <Link key={m.id} href={'/learn/' + m.id} className="group rounded-xl border border-border bg-surface-raised p-5 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus">
                  <p className="font-serif text-heading-sm font-semibold text-text-primary">{m.label}</p>
                  <p className="mt-2 text-body-sm text-text-muted">{product?.tagline ?? ''}</p>
                  <p className="mt-3 text-label text-text-muted">{list.length > 0 ? list.length + ' 条审校条目' : '条目整理中(CONTENT_REQUIRED)'}</p>
                </Link>
              );
            })}
            <Link href="/learn/glossary" className="group rounded-xl border border-seal/25 bg-seal/5 p-5 transition-[box-shadow,transform] duration-base ease-ink hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-focus">
              <p className="font-serif text-heading-sm font-semibold text-text-primary">术语表</p>
              <p className="mt-2 text-body-sm text-text-muted">跨体系常用术语速查:名称、所属体系、简洁定义。</p>
              <p className="mt-3 text-label text-seal">{entries.length} 条术语 →</p>
            </Link>
          </div>
          <p className="mt-8 max-w-2xl text-body-sm text-text-muted">
            条目状态:verified = 已核验(多源核对);reviewed = 已审校(待多源复核)。学习内容只做概念解释,不修改任何排盘规则(生产规则库以知识库审核流程为准)。
          </p>
        </Container>
      </Section>
    </>
  );
}
