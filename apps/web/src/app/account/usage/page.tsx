/**
 * /account/usage(Stage 8-C.12,§58/§59)—— 用户使用情况页;避免过度金融化表述。
 */
import { redirect } from 'next/navigation';
import { Container, Section } from '@fate-platform/ui';
import { currentUser } from '@/server/auth';
import { getPlanOfUser, getPlanDefinition, listUsage } from '@/server/economy/usage-service';
import { getAccount, listLedger } from '@/server/economy/credit-service';
import { utcDayStart } from '@/server/economy/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stage 8-G.12(§31):私有页不进入搜索索引
export const metadata = { robots: { index: false, follow: false } as const };

export default async function UsagePage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const planId = await getPlanOfUser(user.id);
  const plan = await getPlanDefinition(planId);
  const account = await getAccount(user.id);
  const usage = await listUsage(user.id, 50);
  const ledger = await listLedger(user.id, 20);
  const dayStart = utcDayStart().toISOString();
  const today = usage.filter((u) => u.reservedAt >= dayStart);
  const readingToday = today.filter((u) => u.product === 'READING_STANDARD' && u.quotaUsed === 1).length;
  const chatToday = today.filter((u) => u.product === 'CHAT_FOLLOWUP' && u.quotaUsed === 1).length;

  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">使用情况</h1>
        <p className="mt-2 text-body-sm text-text-muted">
          当前计划:<strong>{plan?.planName ?? planId}</strong> · Credits 为平台内部使用额度,当前不支持真钱充值(Stage 8-D 前为测试/平台额度)。
        </p>
        <section className="ink-panel mt-6 p-5">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">今日解读(免费额度)</div>
              <div className="mt-1 font-serif text-heading font-semibold">{readingToday} / {plan?.readingDailyQuota ?? 0}</div>
            </div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">今日追问(免费额度)</div>
              <div className="mt-1 font-serif text-heading font-semibold">{chatToday} / {plan?.chatDailyQuota ?? 0}</div>
            </div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">Credits 余额</div>
              <div className="mt-1 font-serif text-heading font-semibold">{account.balance}</div>
            </div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">近 30 次使用</div>
              <div className="mt-1 font-serif text-heading font-semibold">{usage.slice(0, 30).length}</div>
            </div>
          </div>
        </section>
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">最近使用</h3>
          <div className="mt-3 space-y-2">
            {usage.slice(0, 12).length === 0 ? <p className="text-body-sm text-text-muted">暂无记录</p> : usage.slice(0, 12).map((u) => (
              <div key={u.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{u.product === 'READING_STANDARD' ? 'AI 解读' : '追问'}</span>
                {' '}· {u.method} · {u.status === 'CONFIRMED' ? '已完成' : u.status === 'RELEASED' ? '已释放(失败退款)' : u.status}
                {u.quotaUsed === 1 ? ' · 免费额度' : ''}
                {u.creditsReserved > 0 ? ' · ' + u.creditsReserved + ' Credits' : ''}
                {' '}· {new Date(u.reservedAt).toLocaleString('zh-CN')}
              </div>
            ))}
          </div>
        </section>
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">Credits 明细</h3>
          <div className="mt-3 space-y-2">
            {ledger.length === 0 ? <p className="text-body-sm text-text-muted">暂无记录</p> : ledger.map((l) => (
              <div key={l.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{l.entryType === 'GRANT' ? '授信' : l.entryType === 'USAGE' ? '使用' : l.entryType === 'REFUND' ? '返还' : l.entryType}</span>
                {' '}· {l.amount > 0 ? '+' : ''}{l.amount} · 余额 {l.balanceAfter} · {new Date(l.createdAt).toLocaleString('zh-CN')}
              </div>
            ))}
          </div>
        </section>
      </Container>
    </Section>
  );
}
