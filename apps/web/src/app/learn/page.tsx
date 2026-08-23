import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, Section } from '@fate-platform/ui';
import { PageHero } from '@/components/PageHero';
import { listKnowledgeEntries, LEARN_METHODS } from '@/server/knowledge-index';

export const metadata: Metadata = {
  title: '文化 · 学习',
  description: '从术语到结构,理解八字、大六壬、梅花易数、西洋占星与塔罗如何组织时间、人格与选择。',
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TOPIC_ZH: Record<string, string> = {
  basics: '基础概念', stems: '天干', branches: '地支', wuxing: '五行', shishen: '十神',
  relations: '关系', calendar: '历法', dayun: '大运', general: '总览', aspects: '相位',
  houses: '宫位', planets: '行星', signs: '星座', angles: '四轴', majors: '大阿卡纳',
  minors: '小阿卡纳', spreads: '牌阵', cards: '牌意', hexagrams: '卦', trigrams: '八卦',
};

function topicLabel(t: string): string {
  return TOPIC_ZH[t] ?? t;
}

/**
 * /learn — 文化学习入口(Stage 8-F,§89-§92)
 * 内容全部来自仓库内已审校知识条目(knowledge 目录 entries),只做索引展示,不新增命理内容;
 * 缺失方向由 getMethodsBySide 的 coming-soon 标注,绝不假装有内容。
 */
export default async function LearnPage() {
  const entries = listKnowledgeEntries();
  const byMethod = new Map<string, typeof entries>();
  for (const m of LEARN_METHODS) {
    byMethod.set(m.id, entries.filter((e) => e.method === m.id));
  }

  return (
    <>
      <PageHero
        eyebrow="文化 · 学习"
        title="理解传统,而不只是测试"
        description="这里收录平台审校过的术语与结构知识。理解「为什么这样排」,比只看到结论更重要。"
      />
      <Section spacing="md">
        <Container size="lg">
          <p className="max-w-2xl text-body text-text-secondary">
            以下条目来自平台知识库(Stage 4-6 建立并审校)。每条解读中的「为什么这么说」与「学习」阅读模式,
            会结合你的盘面引用这些依据。条目状态:verified = 多源核对;reviewed = 已有可靠来源,待多源复核。
          </p>
          {LEARN_METHODS.map((m) => {
            const list = byMethod.get(m.id) ?? [];
            if (list.length === 0) {
              return (
                <section key={m.id} className="mt-10">
                  <h2 className="font-serif text-heading font-semibold text-text-primary">{m.label}</h2>
                  <p className="mt-2 text-body-sm text-text-muted">
                    该体系的结构知识条目整理中(CONTENT_REQUIRED)。你可以先通过「学习」阅读模式,在具体盘面中了解术语。
                  </p>
                </section>
              );
            }
            const topics = [...new Set(list.map((e) => e.topic))];
            return (
              <section key={m.id} className="mt-10">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-serif text-heading font-semibold text-text-primary">{m.label}</h2>
                  <p className="text-label text-text-muted">{list.length} 条审校条目</p>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {topics.map((t) => {
                    const items = list.filter((e) => e.topic === t);
                    return (
                      <div key={t} className="rounded-xl border border-border bg-surface-raised p-4">
                        <p className="text-label font-medium text-text-muted">{topicLabel(t)}</p>
                        <ul className="mt-2 space-y-1.5">
                          {items.slice(0, 6).map((e) => (
                            <li key={e.fileName} className="text-body-sm text-text-secondary">
                              <span className="font-medium text-text-primary">{e.title}</span>
                              <span className={'ml-2 rounded-full px-1.5 py-0.5 text-label ' + (e.status === 'verified' ? 'bg-jade/15 text-jade-deep' : 'bg-border text-text-muted')}>
                                {e.status === 'verified' ? '已核验' : '已审校'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
          <section className="mt-12 rounded-xl border border-border bg-surface-raised p-5">
            <p className="text-body-sm text-text-secondary">
              想在实际盘面中学习?进入任一方法页,生成盘面后选择「学习」阅读模式,解释会围绕术语与结构展开。
              前往:<Link href="/east" className="text-seal underline decoration-dashed underline-offset-4">东方体系</Link>
              {' · '}
              <Link href="/west" className="text-seal underline decoration-dashed underline-offset-4">西方体系</Link>
            </p>
          </section>
        </Container>
      </Section>
    </>
  );
}
