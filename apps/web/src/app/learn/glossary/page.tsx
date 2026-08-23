import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@fate-platform/ui';
import { LEARN_METHODS, listKnowledgeEntries } from '@/server/knowledge-index';

export const metadata: Metadata = {
  title: '术语表',
  alternates: { canonical: '/learn/glossary' },
  description: '八字、大六壬、梅花易数、西洋占星与塔罗的常用术语速查:中文名称、所属体系、简洁定义与相关概念。',
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const METHOD_ZH: Record<string, string> = { bazi: '八字', liuren: '大六壬', meihua: '梅花易数', astrology: '西洋占星', tarot: '塔罗' };

/**
 * /learn/glossary — 术语表(Stage 8-G.5,§24/§25)
 * concept explanation,不是新的生产 Knowledge Rule DB;全部来自已审校条目。
 */
export default function GlossaryPage() {
  const entries = listKnowledgeEntries();
  const byMethod = new Map<string, typeof entries>();
  for (const m of LEARN_METHODS) byMethod.set(m.id, entries.filter((e) => e.method === m.id));

  return (
    <Section spacing="lg">
      <Container size="lg">
        <nav aria-label="面包屑" className="text-body-sm text-text-muted">
          <Link href="/" className="hover:text-text-primary">首页</Link>
          <span aria-hidden="true"> / </span>
          <Link href="/learn" className="hover:text-text-primary">学习中心</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-text-primary">术语表</span>
        </nav>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">术语表</h1>
        <p className="mt-3 max-w-2xl text-body text-text-secondary">
          常用术语速查:名称、所属体系、简洁定义。点击术语查看完整概念页与相关条目。全部来自平台人工审校的知识条目。
        </p>
        {LEARN_METHODS.map((m) => {
          const list = byMethod.get(m.id) ?? [];
          if (list.length === 0) {
            return (
              <section key={m.id} className="mt-8">
                <h2 className="font-serif text-heading font-semibold text-text-primary">{METHOD_ZH[m.id] ?? m.id}</h2>
                <p className="mt-2 text-body-sm text-text-muted">该体系术语条目整理中(CONTENT_REQUIRED)。</p>
              </section>
            );
          }
          return (
            <section key={m.id} className="mt-8">
              <h2 className="font-serif text-heading font-semibold text-text-primary">{METHOD_ZH[m.id] ?? m.id}</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((e) => (
                  <Link key={e.slug} href={'/learn/' + m.id + '/' + e.slug} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm hover:bg-surface">
                    <span className="font-medium text-text-primary">{e.title}</span>
                    <span className="ml-2 text-label text-text-muted">{METHOD_ZH[m.id] ?? m.id}</span>
                    <span className="mt-1 block text-text-muted">{e.summary.slice(0, 60)}</span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </Container>
    </Section>
  );
}
