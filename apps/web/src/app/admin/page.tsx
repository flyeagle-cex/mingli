/**
 * /admin(Stage 7-I,§24-25)—— 运营监控;服务端 Admin 角色校验(§25:前端隐藏按钮 ≠ 安全)
 */
import { redirect } from 'next/navigation';
import { Container, Section } from '@fate-platform/ui';
import { requireAdmin } from '@/server/auth';
import { readingMetaStore, feedbackStore, errorStore } from '@/server/stores';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const admin = await requireAdmin();
  if (!admin) redirect('/login');

  const allMeta = await readingMetaStore.list();
  const readings = allMeta.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 30);
  const feedback = await feedbackStore.readLines?.(30) ?? [];
  const errors = await errorStore.readLines?.(30) ?? [];

  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">运营监控</h1>
        <p className="mt-2 text-body-sm text-text-muted">仅管理员可见 · 页面禁止索引 · 数据为最小必要展示</p>

        <section className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">概览</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">历史解读总数</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{allMeta.length}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">用户反馈</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{feedback.length}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">错误记录</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{errors.length}</div></div>
          </div>
        </section>

        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">最近解读(状态 / 方法 / 时间)</h3>
          <div className="mt-3 space-y-2">
            {readings.length === 0 ? <p className="text-body-sm text-text-muted">暂无记录</p> : readings.map((r) => (
              <div key={r.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{r.method}</span> · {r.status} · {r.summary.slice(0, 60)} · {new Date(r.createdAt).toLocaleString('zh-CN')}
              </div>
            ))}
          </div>
        </section>

        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">用户反馈(含 safety_issue)</h3>
          <div className="mt-3 space-y-2">
            {feedback.length === 0 ? <p className="text-body-sm text-text-muted">暂无反馈</p> : feedback.map((f) => (
              <div key={f.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{f.feedbackType}{f.feedbackType === 'safety_issue' ? ' ⚠' : ''}</span> · {f.rating} · {f.method} · {f.comment.slice(0, 120) || '(无说明)'}
              </div>
            ))}
          </div>
        </section>

        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">最近错误</h3>
          <div className="mt-3 space-y-2">
            {errors.length === 0 ? <p className="text-body-sm text-text-muted">暂无错误</p> : errors.map((e) => (
              <div key={e.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{e.errorType}</span> · {e.route} · {e.message.slice(0, 120)} · {new Date(e.createdAt).toLocaleString('zh-CN')}
              </div>
            ))}
          </div>
        </section>
      </Container>
    </Section>
  );
}
