/**
 * /admin(Stage 7-I,§24-25)—— 运营监控;服务端 Admin 角色校验(§25:前端隐藏按钮 ≠ 安全)
 */
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Container, Section } from '@fate-platform/ui';
import { requireAdmin } from '@/server/auth';
import { readingMetaStore, feedbackStore, errorStore } from '@/server/stores';
import { usageSummaryToday, costSummaryToday } from '@/server/economy/usage-service';
import { getSqlDriver } from '@/server/db/sql-driver';
import { orderCounts } from '@/server/payments/orders';
import { membershipCounts } from '@/server/payments/memberships';
import { refundCounts } from '@/server/payments/refunds';
import { getMetrics, setGauge } from '@/server/payments/metrics';
import { refreshManualReviewGauge } from '@/server/payments/manual-reviews';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stage 8-G.12(§31):后台不进入搜索索引
export const metadata = { robots: { index: false, follow: false } as const };

export default async function AdminPage() {
  const admin = await requireAdmin();
  if (!admin) redirect('/login');

  const allMeta = await readingMetaStore.list();
  const readings = allMeta.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 30);
  const commercial = await usageSummaryToday();
  const cost = await costSummaryToday();
  const econTotals = await getSqlDriver().query("SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM usage_records) AS usage_total, (SELECT count(*)::int FROM credit_ledger WHERE entry_type='GRANT') AS grants, (SELECT count(*)::int FROM credit_ledger WHERE entry_type='REFUND') AS refunds");
  const econ = econTotals[0] as Record<string, unknown>;
  const payOrders = await orderCounts();
  const payMemberships = await membershipCounts();
  const payRefunds = await refundCounts();
  // Stage 8-E(§29/§32):支付运营仪表(DB 持久计数;无虚假 Prometheus)
  await setGauge('payments_pending_total', (payOrders.CREATED ?? 0) + (payOrders.PENDING_PAYMENT ?? 0));
  await refreshManualReviewGauge();
  const payMetrics = await getMetrics();
  const payOps = await getSqlDriver().query(
    "SELECT (SELECT count(*)::int FROM payment_recovery_attempts) AS rec_attempts, (SELECT count(*) FILTER (WHERE outcome='FULFILLED')::int FROM payment_recovery_attempts) AS rec_ok, (SELECT count(*) FILTER (WHERE status IN ('OPEN','REVIEWING','ESCALATED'))::int FROM manual_reviews) AS mr_open, (SELECT count(*)::int FROM payment_operation_audit) AS audits",
  );
  const po = payOps[0] as Record<string, unknown>;
  const feedback = await feedbackStore.readLines?.(30) ?? [];
  const errors = await errorStore.readLines?.(30) ?? [];

  return (
    <Section spacing="lg">
      <Container size="lg">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">运营监控</h1>
        <p className="mt-2 text-body-sm text-text-muted">仅管理员可见 · 页面禁止索引 · 数据为最小必要展示</p>
        <nav aria-label="运营监控分区" className="mt-4 flex flex-wrap gap-2 text-body-sm">
          <Link href="#pay-overview" className="rounded-full border border-border px-3 py-1 text-text-secondary hover:bg-surface">支付概览</Link>
          <Link href="#pay-operations" className="rounded-full border border-border px-3 py-1 text-text-secondary hover:bg-surface">支付运营</Link>
          <Link href="#commercial" className="rounded-full border border-border px-3 py-1 text-text-secondary hover:bg-surface">商业概览</Link>
          <Link href="#readings" className="rounded-full border border-border px-3 py-1 text-text-secondary hover:bg-surface">最近解读</Link>
          <Link href="#feedback" className="rounded-full border border-border px-3 py-1 text-text-secondary hover:bg-surface">反馈</Link>
          <Link href="#errors" className="rounded-full border border-border px-3 py-1 text-text-secondary hover:bg-surface">错误</Link>
        </nav>

        <section id="pay-overview" className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">支付概览(Stage 8-D · 沙箱 TEST MODE)</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">订单(已履约/待支付)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payOrders.FULFILLED ?? 0} / {payOrders.PENDING_PAYMENT ?? 0}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">会员(活跃/过期)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payMemberships.active} / {payMemberships.expired}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">退款(请求/完成/人工)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payRefunds.REFUND_REQUESTED ?? 0} / {payRefunds.REFUNDED ?? 0} / {payRefunds.MANUAL_REVIEW ?? 0}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">支付状态</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">BLOCKED_BY_EXTERNAL_CREDENTIAL</div></div>
          </div>
          <p className="mt-2 text-body-sm text-text-muted">无商户凭证 → 真实支付 BLOCKED_BY_EXTERNAL_CREDENTIAL(不伪造 PASS);订单/验签/履约链路经本地签名单测验证(UNIT 级)。退款走 POST /api/admin/payments/refund(ADMIN 校验 + 理由审计)。</p>
        </section>

        <section id="pay-operations" className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">支付运营(Stage 8-E · Payment Operations)</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">恢复(成功/尝试)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{Number(po.rec_ok)} / {Number(po.rec_attempts)}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">人工审核待处理</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{Number(po.mr_open)}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">审计记录</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{Number(po.audits)}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">履约(成功/失败)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payMetrics.fulfillments_total?.value ?? 0} / {payMetrics.fulfillment_failures_total?.value ?? 0}</div></div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">Webhook(收到/无效签名)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payMetrics.webhooks_received_total?.value ?? 0} / {payMetrics.webhooks_invalid_signature_total?.value ?? 0}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">退款(请求/成功)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payMetrics.refunds_requested_total?.value ?? 0} / {payMetrics.refunds_succeeded_total?.value ?? 0}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">对账异常(最近)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payMetrics.reconciliation_mismatch_total?.value ?? 0}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">支付创建总数</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{payMetrics.payments_created_total?.value ?? 0}</div></div>
          </div>
          <p className="mt-2 text-body-sm text-text-muted">人工审核队列:<Link className="text-ink underline" href="/admin/payments/review">/admin/payments/review</Link>(Refresh/Retry/Issue Refund/Mark Reviewed/Escalate 均走正式 domain service,禁止直接改账)。指标为 PG 持久计数(alert 规则见 docs/stage8e/PAYMENT_OBSERVABILITY.md)。</p>
        </section>

        <section id="commercial" className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">商业概览(Stage 8-C)</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">今日确认解读</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{commercial.reading}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">今日确认追问</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{commercial.chat}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">授信 / 返还</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{Number(econ.grants)} / {Number(econ.refunds)}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">今日 Token(入/出)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{cost.inputTokens} / {cost.outputTokens}</div></div>
          </div>
          <p className="mt-2 text-body-sm text-text-muted">模型成本:CONFIG_REQUIRED(未配置官方价格前不显示虚假成本数字,§31)。无 Revenue/GMV —— 本阶段无真实支付。授信请走 POST /api/admin/commercial/grant(服务端 ADMIN 校验 + ledger 审计)。</p>
        </section>

        <section className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">概览</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">历史解读总数</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{allMeta.length}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">用户反馈</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{feedback.length}</div></div>
            <div className="rounded-lg border border-border bg-surface-raised p-3 text-center"><div className="text-label text-text-muted">错误记录</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{errors.length}</div></div>
          </div>
        </section>

        <section id="readings" className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">最近解读(状态 / 方法 / 时间)</h3>
          <div className="mt-3 space-y-2">
            {readings.length === 0 ? <p className="text-body-sm text-text-muted">暂无记录</p> : readings.map((r) => (
              <div key={r.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{r.method}</span> · {r.status} · {r.summary.slice(0, 60)} · {new Date(r.createdAt).toLocaleString('zh-CN')}
              </div>
            ))}
          </div>
        </section>

        <section id="feedback" className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">用户反馈(含 safety_issue)</h3>
          <div className="mt-3 space-y-2">
            {feedback.length === 0 ? <p className="text-body-sm text-text-muted">暂无反馈</p> : feedback.map((f) => (
              <div key={f.id} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary">
                <span className="font-medium text-text-primary">{f.feedbackType}{f.feedbackType === 'safety_issue' ? ' ⚠' : ''}</span> · {f.rating} · {f.method} · {f.comment.slice(0, 120) || '(无说明)'}
              </div>
            ))}
          </div>
        </section>

        <section id="errors" className="ink-panel mt-4 p-5">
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
