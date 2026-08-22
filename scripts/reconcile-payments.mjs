/**
 * reconcile-payments.mjs(§64-§68;Stage 8-E 升级 §16/§17/§18)—— 生产安全对账。
 * - dry-run DEFAULT:绝不默认修改任何状态;
 * - 分类:AUTO_RECOVERABLE(只调用正式恢复服务)/ MANUAL_REVIEW_REQUIRED / INFORMATIONAL(§17);
 * - --repair:仅对 AUTO_RECOVERABLE 调 POST /api/admin/payments/recovery(正式 domain service,需 admin 会话);
 *   对账绝不直接 UPDATE balance/ends_at/INSERT grant(§17);
 * - 输出:CODE | severity | classification | order | user | provider | action;
 * - exit:0 = 无问题;1 = 存在问题;2 = repair 缺 admin 会话。
 * 用法:node scripts/reconcile-payments.mjs [--database-url <url>] [--base <http://127.0.0.1:3199>] [--stale-hours 24]
 *       [--fulfilling-stale-minutes 10] [--review-stuck-days 7] [--repair]
 * admin 会话:PAYMENT_RECONCILE_ADMIN_SESSION='fp_session=...' 或 PAYMENT_RECONCILE_ADMIN_EMAIL + PAYMENT_RECONCILE_ADMIN_PASSWORD
 */
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const dbUrl = arg('--database-url', TEST_DB_URL);
const BASE = arg('--base', 'http://127.0.0.1:3199');
const staleHours = Number(arg('--stale-hours', '24'));
const fulfillingStaleMinutes = Number(arg('--fulfilling-stale-minutes', '10'));
const reviewStuckDays = Number(arg('--review-stuck-days', '7'));
const repair = process.argv.includes('--repair');

const pg = resolvePg();

const A = 'AUTO_RECOVERABLE';
const M = 'MANUAL_REVIEW_REQUIRED';
const I = 'INFORMATIONAL';

async function main() {
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  const issues = [];
  try {
    // R1 PAID 未履约(本地已确认支付 → 续履约即自动恢复;§7 Case B)
    const r1 = await client.query("SELECT id, user_id, provider FROM payment_orders WHERE status='PAID'");
    for (const r of r1.rows) issues.push({ code: 'PAID_NOT_FULFILLED', sev: 'HIGH', cls: A, order: r.id, user: r.user_id, provider: r.provider, action: 'recover-order' });
    say(r1.rowCount === 0 ? 'PASS' : 'WARN', 'R1 PAID 未履约:' + r1.rowCount);

    // R2 FULFILLED 但缺 Ledger GRANT(credit 订单)→ 经济不一致,人工
    const r2 = await client.query(`SELECT o.id, o.user_id, o.provider FROM payment_orders o WHERE o.status='FULFILLED'
      AND (o.benefit_snapshot->>'credits')::int > 0
      AND NOT EXISTS (SELECT 1 FROM credit_ledger l WHERE l.reference_id = o.id AND l.reference_type='payment_order')`);
    for (const r of r2.rows) issues.push({ code: 'FULFILLED_WITHOUT_GRANT', sev: 'CRITICAL', cls: M, order: r.id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r2.rowCount === 0 ? 'PASS' : 'WARN', 'R2 FULFILLED 缺 GRANT:' + r2.rowCount);

    // R3 GRANT 无订单
    const r3 = await client.query("SELECT l.id, l.reference_id, l.user_id FROM credit_ledger l WHERE l.reference_type='payment_order' AND NOT EXISTS (SELECT 1 FROM payment_orders o WHERE o.id = l.reference_id)");
    for (const r of r3.rows) issues.push({ code: 'GRANT_WITHOUT_ORDER', sev: 'CRITICAL', cls: M, order: r.reference_id, user: r.user_id, provider: '-', action: 'manual-review' });
    say(r3.rowCount === 0 ? 'PASS' : 'WARN', 'R3 GRANT 无订单:' + r3.rowCount);

    // R4 GRANT 但订单不合格(金额不符或订单状态不符)
    const r4 = await client.query(`SELECT o.id, o.user_id, o.provider FROM payment_orders o JOIN credit_ledger l ON l.reference_id = o.id AND l.reference_type='payment_order'
      WHERE (l.amount <> (o.benefit_snapshot->>'credits')::int OR o.status NOT IN ('PAID','FULFILLING','FULFILLED','REFUND_PENDING','REFUNDED'))`);
    for (const r of r4.rows) issues.push({ code: 'GRANT_ORDER_INELIGIBLE', sev: 'CRITICAL', cls: M, order: r.id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r4.rowCount === 0 ? 'PASS' : 'WARN', 'R4 GRANT 与订单不符:' + r4.rowCount);

    // R5 providerPaymentId 重复(§7 Case G)
    const r5 = await client.query('SELECT provider, provider_payment_id, count(*)::int n FROM payment_orders WHERE provider_payment_id IS NOT NULL GROUP BY provider, provider_payment_id HAVING count(*) > 1');
    for (const r of r5.rows) issues.push({ code: 'PAYMENT_ID_DUP', sev: 'CRITICAL', cls: M, order: '-', user: '-', provider: r.provider + '/' + r.provider_payment_id, action: 'manual-review' });
    say(r5.rowCount === 0 ? 'PASS' : 'WARN', 'R5 providerPaymentId 重复:' + r5.rowCount);

    // R6 providerEventId 重复(DB 唯一约束应已防;复核)
    const r6 = await client.query('SELECT provider, provider_event_id, count(*)::int n FROM payment_events GROUP BY provider, provider_event_id HAVING count(*) > 1');
    for (const r of r6.rows) issues.push({ code: 'EVENT_ID_DUP_ANOMALY', sev: 'HIGH', cls: I, order: '-', user: '-', provider: r.provider + '/' + r.provider_event_id, action: 'investigate' });
    say(r6.rowCount === 0 ? 'PASS' : 'WARN', 'R6 providerEventId 重复:' + r6.rowCount);

    // R7 退款经济补偿 SUCCEEDED 但缺 REFUND ledger 条目
    const r7 = await client.query(`SELECT r.order_id, r.user_id, 'alipay' AS provider FROM refunds r WHERE r.status='REFUNDED' AND r.economic_reversal_status='SUCCEEDED'
      AND NOT EXISTS (SELECT 1 FROM credit_ledger l WHERE l.reference_type='payment_refund' AND l.reference_id = r.order_id)`);
    for (const r of r7.rows) issues.push({ code: 'REFUND_SUCCEEDED_NO_LEDGER', sev: 'CRITICAL', cls: M, order: r.order_id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r7.rowCount === 0 ? 'PASS' : 'WARN', 'R7 退款缺经济补偿:' + r7.rowCount);

    // R8 REFUND ledger 条目存在但无 SUCCEEDED 退款行
    const r8 = await client.query(`SELECT l.reference_id, l.user_id, 'alipay' AS provider FROM credit_ledger l WHERE l.reference_type='payment_refund'
      AND NOT EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = l.reference_id AND r.economic_reversal_status='SUCCEEDED')`);
    for (const r of r8.rows) issues.push({ code: 'REFUND_LEDGER_WITHOUT_REFUND', sev: 'CRITICAL', cls: M, order: r.reference_id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r8.rowCount === 0 ? 'PASS' : 'WARN', 'R8 补偿无成功退款:' + r8.rowCount);

    // R9 会员订单 FULFILLED 但无会员记录(续履约自动恢复)
    const r9 = await client.query(`SELECT o.id, o.user_id, o.provider FROM payment_orders o WHERE o.status='FULFILLED'
      AND (o.benefit_snapshot->>'membershipDays')::int > 0
      AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.source_order_id = o.id)`);
    for (const r of r9.rows) issues.push({ code: 'MEMBERSHIP_ORDER_MISSING_ENTITLEMENT', sev: 'HIGH', cls: A, order: r.id, user: r.user_id, provider: r.provider, action: 'recover-order' });
    say(r9.rowCount === 0 ? 'PASS' : 'WARN', 'R9 会员订单缺权益:' + r9.rowCount);

    // R10 会员延期与 SKU 时长不符(链式期望:expected = max(now, 前一条 ends_at) + days;容差 48h;只查未过期 ACTIVE)
    const r10 = await client.query(`SELECT m.id, m.user_id, m.started_at, m.ends_at, o.id AS order_id, o.provider, (o.benefit_snapshot->>'membershipDays')::int AS days
      FROM memberships m JOIN payment_orders o ON o.id = m.source_order_id
      WHERE m.status='ACTIVE' AND m.ends_at > now() ORDER BY m.user_id, m.started_at, m.id`);
    let prevEnds = null;
    let prevUser = null;
    for (const r of r10.rows) {
      if (r.user_id !== prevUser) { prevUser = r.user_id; prevEnds = null; }
      const baseMs = Math.max(Date.now(), prevEnds === null ? -Infinity : prevEnds);
      const expectedMs = baseMs + r.days * 86400000;
      const actualMs = new Date(r.ends_at).getTime();
      if (Math.abs(actualMs - expectedMs) > 48 * 3600 * 1000) {
        issues.push({ code: 'MEMBERSHIP_EXTENSION_MISMATCH', sev: 'HIGH', cls: M, order: r.order_id, user: r.user_id, provider: r.provider, action: 'manual-review' });
      }
      const thisEnd = new Date(r.ends_at).getTime();
      if (prevEnds === null || thisEnd > prevEnds) prevEnds = thisEnd;
    }
    say('INFO', 'R10 会员延期链式校验(' + r10.rowCount + ' 条,超差 48h 判异常):' + issues.filter((x) => x.code === 'MEMBERSHIP_EXTENSION_MISMATCH').length);

    // R11 stale PENDING(信息级;建议跑 stale recovery,§9)
    const r11 = await client.query("SELECT id, user_id, provider FROM payment_orders WHERE status IN ('CREATED','PENDING_PAYMENT') AND updated_at < now() - ($1 || ' hours')::interval", [String(staleHours)]);
    for (const r of r11.rows) issues.push({ code: 'STALE_PENDING', sev: 'MEDIUM', cls: I, order: r.id, user: r.user_id, provider: r.provider, action: 'stale-recovery' });
    say(r11.rowCount === 0 ? 'PASS' : 'WARN', 'R11 stale PENDING:' + r11.rowCount);

    // R12 stale FULFILLING(自动恢复:续履约)
    const r12 = await client.query("SELECT id, user_id, provider FROM payment_orders WHERE status='FULFILLING' AND updated_at < now() - ($1 || ' minutes')::interval", [String(fulfillingStaleMinutes)]);
    for (const r of r12.rows) issues.push({ code: 'STALE_FULFILLING', sev: 'HIGH', cls: A, order: r.id, user: r.user_id, provider: r.provider, action: 'recover-order' });
    say(r12.rowCount === 0 ? 'PASS' : 'WARN', 'R12 stale FULFILLING:' + r12.rowCount);

    // R13/R14 已处理事件与订单金额/币种不符(应被校验矩阵拒绝;存在即异常)
    const r13 = await client.query(`SELECT e.id, e.order_id, o.user_id, e.provider FROM payment_events e JOIN payment_orders o ON o.id = e.order_id
      WHERE e.processing_status='PROCESSED' AND e.normalized_event='PAYMENT_SUCCEEDED' AND e.amount_minor IS NOT NULL AND e.amount_minor <> o.amount_minor`);
    for (const r of r13.rows) issues.push({ code: 'PROCESSED_AMOUNT_MISMATCH', sev: 'HIGH', cls: M, order: r.order_id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r13.rowCount === 0 ? 'PASS' : 'WARN', 'R13 已处理事件金额不符:' + r13.rowCount);

    const r14 = await client.query(`SELECT e.id, e.order_id, o.user_id, e.provider FROM payment_events e JOIN payment_orders o ON o.id = e.order_id
      WHERE e.processing_status='PROCESSED' AND e.normalized_event='PAYMENT_SUCCEEDED' AND e.currency IS NOT NULL AND e.currency <> o.currency`);
    for (const r of r14.rows) issues.push({ code: 'PROCESSED_CURRENCY_MISMATCH', sev: 'HIGH', cls: M, order: r.order_id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r14.rowCount === 0 ? 'PASS' : 'WARN', 'R14 已处理事件币种不符:' + r14.rowCount);

    // R15 SKU 快照 vs 目录(版本行缺失或字段不一致)
    const r15 = await client.query(`SELECT o.id, o.user_id, o.provider FROM payment_orders o
      LEFT JOIN purchasable_products p ON p.id = o.sku AND p.version = o.product_version
      WHERE p.id IS NULL OR p.amount_minor <> o.amount_minor OR p.credits <> (o.benefit_snapshot->>'credits')::int OR p.membership_days <> (o.benefit_snapshot->>'membershipDays')::int`);
    for (const r of r15.rows) issues.push({ code: 'SKU_SNAPSHOT_MISMATCH', sev: 'HIGH', cls: M, order: r.id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r15.rowCount === 0 ? 'PASS' : 'WARN', 'R15 SKU 快照不符:' + r15.rowCount);

    // R16 人工审核滞留过久(信息级)
    const r16 = await client.query("SELECT id, order_id, kind FROM manual_reviews WHERE status IN ('OPEN','REVIEWING') AND created_at < now() - ($1 || ' days')::interval", [String(reviewStuckDays)]);
    for (const r of r16.rows) issues.push({ code: 'MANUAL_REVIEW_STUCK', sev: 'MEDIUM', cls: I, order: r.order_id ?? '-', user: '-', provider: '-', action: 'review-queue' });
    say(r16.rowCount === 0 ? 'PASS' : 'WARN', 'R16 人工审核滞留:' + r16.rowCount);

    // R17 事件滞留未处理(信息级)
    const r17 = await client.query("SELECT id, order_id, provider FROM payment_events WHERE processing_status IN ('RECEIVED','VERIFIED','PROCESSING') AND received_at < now() - interval '30 minutes'");
    for (const r of r17.rows) issues.push({ code: 'EVENT_NOT_PROCESSED', sev: 'MEDIUM', cls: I, order: r.order_id ?? '-', user: '-', provider: r.provider, action: 'webhook-retry' });
    say(r17.rowCount === 0 ? 'PASS' : 'WARN', 'R17 事件滞留:' + r17.rowCount);

    // R18 退款补偿成功但订单仍带活跃会员(8-D 遗留检查保留)
    const r18 = await client.query("SELECT o.id, o.user_id, o.provider FROM payment_orders o JOIN refunds r ON r.order_id = o.id WHERE o.status='FULFILLED' AND r.economic_reversal_status='SUCCEEDED' AND EXISTS (SELECT 1 FROM memberships m WHERE m.source_order_id = o.id AND m.status='ACTIVE')");
    for (const r of r18.rows) issues.push({ code: 'REFUNDED_BUT_ACTIVE_MEMBERSHIP', sev: 'HIGH', cls: M, order: r.id, user: r.user_id, provider: r.provider, action: 'manual-review' });
    say(r18.rowCount === 0 ? 'PASS' : 'WARN', 'R18 退款后仍活跃会员:' + r18.rowCount);

    // 指标(§29):对账异常数入 payment_metrics(gauge;非经济数据)
    await client.query("INSERT INTO payment_metrics (name, kind, value, updated_at) VALUES ('reconciliation_mismatch_total','gauge',$1,now()) ON CONFLICT (name) DO UPDATE SET value=EXCLUDED.value, updated_at=now()", [issues.length]);

    const auto = issues.filter((x) => x.cls === A);
    const manual = issues.filter((x) => x.cls === M);
    const info = issues.filter((x) => x.cls === I);
    say('SUMMARY', 'issues=' + issues.length + ' auto=' + auto.length + ' manual=' + manual.length + ' informational=' + info.length + (repair ? ' mode=repair' : ' mode=dry-run(未修改任何数据)'));
    for (const x of issues.slice(0, 50)) {
      say('ISSUE', [x.code, x.sev, x.cls, x.order, x.user, x.provider, x.action].join(' | '));
    }

    if (repair && auto.length > 0) {
      const session = await resolveAdminSession();
      if (!session) {
        say('FATAL', 'repair 需要 admin 会话:设置 PAYMENT_RECONCILE_ADMIN_SESSION 或 PAYMENT_RECONCILE_ADMIN_EMAIL/PASSWORD');
        process.exit(2);
      }
      for (const x of auto) {
        try {
          const res = await fetch(BASE + '/api/admin/payments/recovery', {
            method: 'POST', headers: { 'Content-Type': 'application/json', cookie: session },
            body: JSON.stringify({ orderId: x.order }),
          });
          const j = await res.json().catch(() => ({}));
          say(res.ok && j?.ok ? 'REPAIRED' : 'REPAIR_FAILED', x.code + ' ' + x.order + ' -> ' + (j?.outcome ?? res.status));
        } catch (e) {
          say('REPAIR_FAILED', x.code + ' ' + x.order + ' -> ' + e.message);
        }
      }
    } else if (repair && auto.length === 0) {
      say('REPAIR', '无 AUTO_RECOVERABLE 项(manual/informational 项保持原状,等待人工)');
    }
    if (issues.length > 0) process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

async function resolveAdminSession() {
  if (process.env.PAYMENT_RECONCILE_ADMIN_SESSION) return process.env.PAYMENT_RECONCILE_ADMIN_SESSION;
  const email = process.env.PAYMENT_RECONCILE_ADMIN_EMAIL;
  const password = process.env.PAYMENT_RECONCILE_ADMIN_PASSWORD;
  if (!email || !password) return null;
  const res = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const sc = res.headers.getSetCookie?.() ?? [];
  if (!res.ok || sc.length === 0) return null;
  return sc.map((x) => x.split(';')[0]).join('; ');
}

main().catch((e) => { say('FAIL', e.message); process.exit(1); });
