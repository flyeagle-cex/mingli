import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button, Container, Section } from '@fate-platform/ui';
import { LEARN_METHODS, listKnowledgeEntries, getKnowledgeEntry, listRelatedEntries } from '@/server/knowledge-index';
import { getProductMethod } from '@/config/methods';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return listKnowledgeEntries().map((e) => ({ method: e.method, entry: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ method: string; entry: string }> }): Promise<Metadata> {
  const { method, entry } = await params;
  const item = getKnowledgeEntry(method, entry);
  const methodLabel = LEARN_METHODS.find((m) => m.id === method)?.label ?? method;
  if (!item) return { title: '未找到学习条目' };
  return {
    title: item.title + '｜' + methodLabel + '学习',
    description: item.summary.slice(0, 150),
    alternates: { canonical: '/learn/' + method + '/' + entry },
  };
}

/**
 * /learn/[method]/[entry] — 概念学习页(Stage 8-G.3,§15/§21)
 * 内容 = 知识条目 Summary + Cautions + tags(公开教育内容,§124:不等于生产 Rule DB);
 * 不渲染 Rules/Professional;无编造;缺条目 → 404。
 */
export default async function LearnEntryPage({ params }: { params: Promise<{ method: string; entry: string }> }) {
  const { method, entry } = await params;
  const item = getKnowledgeEntry(method, entry);
  const methodMeta = LEARN_METHODS.find((m) => m.id === method);
  if (!item || !methodMeta) notFound();
  const product = getProductMethod(method);
  const related = listRelatedEntries(item, 4);

  return (
    <Section spacing="lg">
      <Container size="md">
        <nav aria-label="面包屑" className="text-body-sm text-text-muted">
          <Link href="/" className="hover:text-text-primary">首页</Link>
          <span aria-hidden="true"> / </span>
          <Link href="/learn" className="hover:text-text-primary">学习中心</Link>
          <span aria-hidden="true"> / </span>
          <Link href={'/learn/' + method} className="hover:text-text-primary">{methodMeta.label}</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-text-primary">{item.title}</span>
        </nav>

        <article>
          <header className="mt-4">
            <p className="text-label font-medium uppercase tracking-widest text-text-muted">{methodMeta.label} · 概念</p>
            <h1 className="mt-2 font-serif text-display-sm font-semibold text-text-primary">{item.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={'rounded-full px-2.5 py-0.5 text-label ' + (item.status === 'verified' ? 'bg-jade/15 text-jade-deep' : 'bg-border text-text-muted')}>
                {item.status === 'verified' ? '已核验 · 多源核对' : '已审校 · 人工复核'}
              </span>
              {item.tags.map((t) => (
                <span key={t} className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-label text-text-muted">{t}</span>
              ))}
            </div>
          </header>

          <section className="mt-6">
            <h2 className="font-serif text-heading-sm font-semibold text-text-primary">一句话理解</h2>
            <p className="mt-2 text-body-lg text-text-secondary">{item.summary}</p>
          </section>

          {item.cautions.length > 0 ? (
            <section className="mt-6 rounded-xl border border-border bg-surface-raised p-5">
              <h2 className="font-serif text-heading-sm font-semibold text-text-primary">需要注意</h2>
              <ul className="mt-2 space-y-1 text-body-sm text-text-secondary">
                {item.cautions.map((c, i) => (
                  <li key={i} className="flex gap-2"><span aria-hidden="true" className="text-seal">·</span><span>{c}</span></li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mt-6">
            <h2 className="font-serif text-heading-sm font-semibold text-text-primary">它在工具中如何出现</h2>
            <p className="mt-2 text-body text-text-secondary">
              生成{methodMeta.label}盘面后,相关结构与依据会在「为什么这么说」面板与「学习」阅读模式中结合你的盘面解释;
              本条为平台审校的公开学习资料,展示口径与生产规则库一致,但不作为新的解释指令。
            </p>
          </section>

          {related.length > 0 ? (
            <section className="mt-6">
              <h2 className="font-serif text-heading-sm font-semibold text-text-primary">相关概念</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link href={'/learn/' + method + '/' + r.slug} className="block rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary hover:bg-surface hover:text-text-primary">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <footer className="mt-8 rounded-xl border border-border bg-surface-raised p-5">
            <p className="text-body-sm text-text-secondary">理解了概念,试试真实工具:{product?.tagline ?? ''}</p>
            <div className="mt-3">
              <Button href={'/method/' + method} size="sm">体验{methodMeta.label} →</Button>
            </div>
          </footer>
        </article>
      </Container>
    </Section>
  );
}
