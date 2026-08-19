/**
 * /share/[token](Stage 7-E,§15-16)—— 公开分享页
 * - 仅展示已分享且未撤销的 Reading;不暴露 userId/email/prompt/模型元数据;
 * - 出生时间等隐私输入默认不展示(§16)。
 */
import { notFound } from 'next/navigation';
import { Container, Section } from '@fate-platform/ui';
import { shareStore, readingMetaStore } from '@/server/stores';
import { allMethodRepos } from '@/server/reading-repos';
import { getReading } from '@fate-platform/interpretation-core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = shareStore.get(token);
  if (!share || share.revokedAt) notFound();
  const meta = readingMetaStore.get(share.readingId);
  if (!meta) notFound();
  let reading: Awaited<ReturnType<typeof getReading>> = null;
  for (const repo of allMethodRepos()) {
    reading = await getReading(repo, share.readingId);
    if (reading) break;
  }
  if (!reading) notFound();

  const interpretation = reading.interpretation as { summary?: { content?: string }; topicSections?: Array<{ title?: string; content?: string }> } | undefined;
  const topicSections = interpretation?.topicSections ?? [];
  const warnings = reading.warnings ?? [];

  return (
    <Section spacing="lg">
      <Container size="md">
        <p className="text-label font-medium uppercase tracking-widest text-text-muted">分享的解读 · {meta.method}</p>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">{meta.summary}</h1>
        <p className="mt-2 text-body-sm text-text-muted">生成于 {new Date(meta.createdAt).toLocaleString('zh-CN')} · 历史快照(不会重新计算)</p>

        {warnings.length > 0 ? (
          <div className="mt-6 rounded-lg border border-border bg-surface-raised px-4 py-3">
            {warnings.map((w, i) => (<p key={i} className="text-body-sm text-text-muted">⚠ {w}</p>))}
          </div>
        ) : null}

        {interpretation?.summary?.content ? (
          <section className="ink-panel mt-6 p-5">
            <h3 className="font-serif text-heading-sm font-semibold text-text-primary">核心解读</h3>
            <p className="mt-3 text-body text-text-primary">{interpretation.summary.content}</p>
          </section>
        ) : null}

        {topicSections.length > 0 ? (
          <section className="ink-panel mt-4 p-5">
            <h3 className="font-serif text-heading-sm font-semibold text-text-primary">专题解读</h3>
            <div className="mt-3 space-y-3">
              {topicSections.map((s, i) => s.content ? (
                <div key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2">
                  <p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{s.title}</span> {s.content}</p>
                </div>
              ) : null)}
            </div>
          </section>
        ) : null}

        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">使用声明</h3>
          <p className="mt-2 text-body-sm text-text-muted">本站内容仅用于文化探索与娱乐参考,不代替医学、法律、财务等专业意见。解读由确定性引擎生成盘面、AI 仅作文化解释。</p>
        </section>
      </Container>
    </Section>
  );
}
