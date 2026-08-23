import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button, Container, Section } from '@fate-platform/ui';
import { LEARN_METHODS, listEntriesByMethod } from '@/server/knowledge-index';
import { getProductMethod } from '@/config/methods';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return LEARN_METHODS.map((m) => ({ method: m.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ method: string }> }): Promise<Metadata> {
  const { method } = await params;
  const meta = LEARN_METHODS.find((m) => m.id === method);
  const product = getProductMethod(method);
  if (!meta) return { title: '未找到学习方法' };
  const count = listEntriesByMethod(method).length;
  return {
    title: meta.label + '学习 · 术语与结构',
    description: (product?.tagline ?? '') + ' 平台审校的知识条目:从术语到结构,理解' + meta.label + '如何组织时间、人格与选择。共 ' + count + ' 条。',
    alternates: { canonical: '/learn/' + method },
  };
}

const TOPIC_ZH: Record<string, string> = {
  basics: '基础概念', stems: '天干', branches: '地支', wuxing: '五行', shishen: '十神',
  relations: '关系', relationship: '关系', calendar: '历法', dayun: '大运', general: '总览', aspects: '相位',
  houses: '宫位', planets: '行星', signs: '星座', angles: '四轴', majors: '大阿卡纳', major: '大阿卡纳',
  minors: '小阿卡纳', minor: '小阿卡纳', spreads: '牌阵', cards: '牌意', hexagrams: '卦', trigrams: '八卦',
  topics: '专题', transmissions: '三传', concepts: '概念', rules: '规则', synthesis: '综合',
  positions: '牌位', suits: '花色',
};

function topicLabel(t: string): string { return TOPIC_ZH[t] ?? t; }

export default async function LearnMethodPage({ params }: { params: Promise<{ method: string }> }) {
  const { method } = await params;
  const meta = LEARN_METHODS.find((m) => m.id === method);
  const product = getProductMethod(method);
  if (!meta) notFound();
  const entries = listEntriesByMethod(method);
  const topics = Array.from(new Set(entries.map((e) => e.topic)));

  return (
    <Section spacing="lg">
      <Container size="lg">
        <nav aria-label="面包屑" className="text-body-sm text-text-muted">
          <Link href="/" className="hover:text-text-primary">首页</Link>
          <span aria-hidden="true"> / </span>
          <Link href="/learn" className="hover:text-text-primary">学习中心</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-text-primary">{meta.label}</span>
        </nav>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">{meta.label} · 术语与结构</h1>
        <p className="mt-3 max-w-2xl text-body text-text-secondary">
          {product?.description ?? ''} 以下条目来自平台知识库(人工审校),帮助你理解盘面中的术语与「为什么这样排」。
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button href={'/method/' + method} size="sm">开始体验{meta.label} →</Button>
          <Button href="/learn/glossary" size="sm" variant="secondary">全部术语表</Button>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {topics.map((t) => {
            const items = entries.filter((e) => e.topic === t);
            return (
              <section key={t} className="rounded-xl border border-border bg-surface-raised p-5">
                <h2 className="font-serif text-heading-sm font-semibold text-text-primary">{topicLabel(t)}</h2>
                <ul className="mt-3 space-y-2">
                  {items.map((e) => (
                    <li key={e.slug}>
                      <Link href={'/learn/' + method + '/' + e.slug} className="flex items-baseline gap-2 text-body-sm text-text-secondary hover:text-text-primary">
                        <span className="shrink-0">{e.title}</span>
                        <span className={'ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-label ' + (e.status === 'verified' ? 'bg-jade/15 text-jade-deep' : 'bg-border text-text-muted')}>
                          {e.status === 'verified' ? '已核验' : '已审校'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {entries.length === 0 ? (
          <p className="mt-6 text-body-sm text-text-muted">该体系的结构知识条目整理中(CONTENT_REQUIRED);可先通过方法页「学习」阅读模式了解术语。</p>
        ) : null}
      </Container>
    </Section>
  );
}
