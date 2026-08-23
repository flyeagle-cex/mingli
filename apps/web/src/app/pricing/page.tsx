/**
 * /pricing(§70/§71)—— 产品目录页;价格/币种/权益/是否自动续费必须清晰。
 */
import { Container, Section } from '@fate-platform/ui';
import { listProducts } from '@/server/payments/catalog';
import { paymentConfig } from '@/server/payments/alipay-provider';
import { betaConfig } from '@/server/beta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stage 8-G.12(§31):支付冻结期目录页不进入搜索索引
export const metadata = { robots: { index: false, follow: false } as const };

export default async function PricingPage() {
  const products = await listProducts();
  const cfg = paymentConfig();
  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">购买</h1>
        <p className="mt-2 text-body-sm text-text-muted">
          Credits 为平台内部使用额度;会员为固定期限计划,<strong>不会自动续费</strong>。
          {!cfg.enabled ? '购买功能暂未开放(支付系统已冻结,保留未来启用)。' : cfg.mode === 'sandbox' ? '当前为沙箱(TEST MODE)环境。' : ''}
        </p>
        {!cfg.enabled ? (
          <p className="mt-3 rounded-lg border border-border bg-surface-raised px-4 py-3 text-body-sm text-text-secondary">
            {betaConfig().publicBeta ? '当前处于免费体验阶段:' : ''}所有用户使用免费体验额度;本页仅展示已配置的产品目录,不提供购买入口。
          </p>
        ) : null}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <div key={p.sku} className="ink-panel rounded-xl border border-border bg-surface p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">{p.displayName}</h3>
              <p className="mt-1 text-body-sm text-text-muted">{p.description}</p>
              <div className="mt-3 font-serif text-heading font-semibold text-text-primary">
                ¥{(p.amountMinor / 100).toFixed(2)} <span className="text-body-sm text-text-muted">{p.currency}</span>
              </div>
              <ul className="mt-3 space-y-1 text-body-sm text-text-secondary">
                {p.credits > 0 ? <li>· {p.credits} Credits(平台内部使用额度)</li> : null}
                {p.membershipDays > 0 ? <li>· 会员 {p.membershipDays} 天(固定期限,不自动续费)</li> : null}
              </ul>
              <p className="mt-3 text-label text-text-muted">SKU:{p.sku} · 价格由服务器确定</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-body-sm text-text-muted">支付仅以支付宝异步通知验签为准;浏览器跳转页面不改变任何余额/会员状态。</p>
      </Container>
    </Section>
  );
}
