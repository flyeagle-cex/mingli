/**
 * /admin/payments/review(§19/§20)—— 人工审核队列;服务端 ADMIN 校验(API 同样服务端校验)。
 */
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Container, Section } from '@fate-platform/ui';
import { requireAdmin } from '@/server/auth';
import { listManualReviews } from '@/server/payments/manual-reviews';
import { getSqlDriver } from '@/server/db/sql-driver';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stage 8-G.12(§31):后台不进入搜索索引
export const metadata = { robots: { index: false, follow: false } as const };

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireAdmin();
  if (!admin) redirect('/login');
  const sp = await searchParams;
  const status = typeof sp.status === 'string' ? sp.status : '';
  const reviews = await listManualReviews({
    status: (['OPEN', 'REVIEWING', 'RESOLVED', 'ESCALATED'].includes(status) ? status : undefined) as 'OPEN' | 'REVIEWING' | 'RESOLVED' | 'ESCALATED' | undefined,
    limit: 200,
  });
  const counts = await getSqlDriver().query("SELECT status, count(*)::int n FROM manual_reviews GROUP BY status");
  const countMap: Record<string, number> = {};
  for (const r of counts as Array<Record<string, unknown>>) countMap[String(r.status)] = Number(r.n);

  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">支付人工审核队列</h1>
        <p className="mt-2 text-body-sm text-text-muted">无法安全自动处理的经济异常(金额/币种/支付ID冲突/余额不足/退款政策等)进入此队列;所有动作走正式 domain service,禁止直接改账。</p>
        <div className="mt-4 flex flex-wrap gap-2 text-body-sm">
          {['OPEN', 'REVIEWING', 'ESCALATED', 'RESOLVED'].map((s) => (
            <Link key={s} href={'/admin/payments/review' + (status === s ? '' : '?status=' + s)} className={'rounded-full px-3 py-1 border ' + (status === s || (!status && s === 'OPEN') ? 'border-ink text-text-primary' : 'border-border text-text-muted')}>
              {s} ({countMap[s] ?? 0})
            </Link>
          ))}
        </div>
        <div className="ink-panel mt-6 overflow-x-auto">
          <table className="w-full text-left text-body-sm">
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th className="px-3 py-2">Order</th><th className="px-3 py-2">类型</th><th className="px-3 py-2">原因</th>
                <th className="px-3 py-2">严重度</th><th className="px-3 py-2">状态</th><th className="px-3 py-2">创建时间</th><th className="px-3 py-2">操作</th>
              </tr>
            </thead>
            <tbody>
              {reviews.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-4 text-text-muted">暂无人工审核项</td></tr>
              ) : reviews.map((r) => (
                <tr key={r.id} className="border-b border-border/50">
                  <td className="px-3 py-2 font-mono text-xs">{r.orderId ?? '—'}</td>
                  <td className="px-3 py-2">{r.kind}</td>
                  <td className="px-3 py-2">{r.reasonCode}</td>
                  <td className="px-3 py-2">{r.severity}</td>
                  <td className="px-3 py-2">{r.status}</td>
                  <td className="px-3 py-2 text-text-muted">{new Date(r.createdAt).toLocaleString('zh-CN')}</td>
                  <td className="px-3 py-2"><Link className="text-ink underline" href={'/admin/payments/review/' + r.id}>查看/处理</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Container>
    </Section>
  );
}
