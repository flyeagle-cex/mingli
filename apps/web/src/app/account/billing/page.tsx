/**
 * /account/billing(§72)—— 会员/余额/订单(用户视角;不显示 Provider 密钥)。
 */
import { redirect } from 'next/navigation';
import { Container, Section } from '@fate-platform/ui';
import { currentUser } from '@/server/auth';
import { getPlanOfUser } from '@/server/economy/usage-service';
import { getAccount } from '@/server/economy/credit-service';
import { getActiveMembership } from '@/server/payments/memberships';
import { listOrders } from '@/server/payments/orders';
import { paymentConfig } from '@/server/payments/alipay-provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stage 8-G.12(§31):私有页不进入搜索索引
export const metadata = { robots: { index: false, follow: false } as const };

/** 用户视角状态标签(§55/§56):不暴露内部敏感原因;浏览器关闭后重进页面读到的是服务端真实状态 */
function statusLabel(status: string): string {
  switch (status) {
    case 'CREATED': return '待支付';
    case 'PENDING_PAYMENT': return '待支付';
    case 'PAID': return '已支付,处理中';
    case 'FULFILLING': return '已支付,处理中';
    case 'FULFILLED': return '已完成';
    case 'FAILED': return '支付失败';
    case 'CANCELLED': return '已取消';
    case 'EXPIRED': return '已过期';
    case 'REFUND_PENDING': return '退款处理中';
    case 'REFUNDED': return '已退款';
    case 'MANUAL_REVIEW': return '人工处理中';
    default: return status;
  }
}

export default async function BillingPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  const membership = await getActiveMembership(user.id);
  const planId = await getPlanOfUser(user.id);
  const account = await getAccount(user.id);
  const orders = await listOrders(user.id, 30);
  const cfg = paymentConfig();
  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">账单与订单</h1>
        {!cfg.enabled ? (
          <p className="mt-3 rounded-lg border border-border bg-surface-raised px-4 py-3 text-body-sm text-text-secondary">
            购买功能暂未开放(支付系统已冻结,保留未来启用)。当前所有用户使用免费体验额度;历史订单与余额照常展示。
          </p>
        ) : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
            <div className="text-label text-text-muted">当前计划</div>
            <div className="mt-1 font-serif text-heading font-semibold">{planId}</div>
          </div>
          <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
            <div className="text-label text-text-muted">会员到期</div>
            <div className="mt-1 font-serif text-heading font-semibold">{membership ? new Date(membership.endsAt).toLocaleDateString('zh-CN') : '无会员'}</div>
          </div>
          <div className="rounded-lg border border-border bg-surface-raised p-3 text-center">
            <div className="text-label text-text-muted">Credits 余额</div>
            <div className="mt-1 font-serif text-heading font-semibold">{account.balance}</div>
          </div>
        </div>
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">订单</h3>
          <div className="mt-3 space-y-2">
            {orders.length === 0 ? <p className="text-body-sm text-text-muted">暂无订单</p> : orders.map((o) => (
              <div key={o.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{o.displayName}</span>
                {' '}· ¥{(o.amountMinor / 100).toFixed(2)} {o.currency} · {statusLabel(o.status)}
                {' '}· {new Date(o.createdAt).toLocaleString('zh-CN')}
              </div>
            ))}
          </div>
        </section>
      </Container>
    </Section>
  );
}
