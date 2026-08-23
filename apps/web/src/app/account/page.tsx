import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button, Container, Section } from '@fate-platform/ui';
import { currentUser } from '@/server/auth';
import { readingMetaStore, favoriteStore } from '@/server/stores';
import { getPlanOfUser, getPlanDefinition } from '@/server/economy/usage-service';
import { utcDayStart } from '@/server/economy/types';
import { listUsage } from '@/server/economy/usage-service';

export const metadata: Metadata = {
  title: '账户',
  robots: { index: false, follow: false },
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const METHOD_ZH: Record<string, string> = { bazi: '八字', liuren: '大六壬', meihua: '梅花易数', astrology: '西洋占星', tarot: '塔罗' };

/**
 * /account — 我的探索空间(Stage 8-F,§84-§88)
 * 服务端渲染:最近探索 / 收藏数 / 体验额度 / 账户信息。
 * 支付冻结(§3/§86):普通用户不展示任何购买入口;支付基础设施保留。
 */
export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect('/login');

  const allMeta = await readingMetaStore.list();
  const mine = allMeta
    .filter((m) => m.ownerUserId === user.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const favorites = (await favoriteStore.list()).filter((f) => f.userId === user.id);
  const planId = await getPlanOfUser(user.id);
  const plan = await getPlanDefinition(planId);
  const usage = await listUsage(user.id, 50);
  const dayStart = utcDayStart().toISOString();
  const today = usage.filter((u) => u.reservedAt >= dayStart);
  const readingToday = today.filter((u) => u.product === 'READING_STANDARD' && u.quotaUsed === 1).length;
  const chatToday = today.filter((u) => u.product === 'CHAT_FOLLOWUP' && u.quotaUsed === 1).length;

  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">我的探索空间</h1>
        <p className="mt-2 text-body-sm text-text-muted">
          已登录:{user.email}{user.role === 'admin' ? ' · 管理员' : ''}
        </p>

        {/* 体验额度(§4:强调免费额度,不强调钱包) */}
        <section className="ink-panel mt-6 p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">今日解读(免费额度)</div>
              <div className="mt-1 font-serif text-heading font-semibold text-text-primary">{readingToday} / {plan?.readingDailyQuota ?? 0}</div>
            </div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">今日追问(免费额度)</div>
              <div className="mt-1 font-serif text-heading font-semibold text-text-primary">{chatToday} / {plan?.chatDailyQuota ?? 0}</div>
            </div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
              <div className="text-label text-text-muted">当前计划</div>
              <div className="mt-1 font-serif text-heading font-semibold text-text-primary">{plan?.planName ?? planId}</div>
            </div>
          </div>
          <p className="mt-3 text-body-sm text-text-muted">购买功能暂未开放;当前为免费体验额度,明细见使用情况页。</p>
        </section>

        {/* 最近探索(§85) */}
        <section className="ink-panel mt-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-heading-sm font-semibold text-text-primary">最近探索</h3>
            <Link href="/account/history" className="text-body-sm text-seal underline decoration-dashed underline-offset-4">全部历史</Link>
          </div>
          {mine.length === 0 ? (
            <p className="mt-3 text-body-sm text-text-muted">还没有探索记录。去选一种方式开始吧。</p>
          ) : (
            <div className="mt-3 space-y-2">
              {mine.slice(0, 5).map((m) => (
                <Link key={m.id} href={'/method/' + (m.method ?? 'bazi') + '?reading=' + m.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary hover:bg-surface">
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium text-text-primary">{METHOD_ZH[m.method] ?? m.method}</span>
                    {' '}· {m.summary.slice(0, 60)}
                  </span>
                  <span className="shrink-0 text-label text-text-muted">{new Date(m.createdAt).toLocaleDateString('zh-CN')}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* 收藏 / 分享(§81-§83) */}
        <section className="ink-panel mt-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-heading-sm font-semibold text-text-primary">收藏与分享</h3>
            <Link href="/account/favorites" className="text-body-sm text-seal underline decoration-dashed underline-offset-4">我的收藏</Link>
          </div>
          <p className="mt-3 text-body-sm text-text-secondary">
            收藏 {favorites.length} 条 · 历史记录 = 所有探索;收藏 = 你主动保存的重要探索。
            分享链接可被持有链接的人查看,请勿分享包含隐私信息的解读。
          </p>
        </section>

        {/* 账户操作(§87/§88) */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">账户</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button href="/account/history" size="sm">历史记录</Button>
            <Button href="/account/usage" size="sm" variant="secondary">使用情况</Button>
            {user.role === 'admin' ? <Button href="/admin" size="sm" variant="ghost">运营监控</Button> : null}
            <Button href="/about#disclaimer" size="sm" variant="ghost">使用声明</Button>
          </div>
          <p className="mt-3 text-body-sm text-text-muted">
            数据与隐私:解读与登录账户关联;可在历史记录中逐条删除(不可恢复)。分享前请确认内容不含个人敏感信息。
          </p>
        </section>
      </Container>
    </Section>
  );
}
