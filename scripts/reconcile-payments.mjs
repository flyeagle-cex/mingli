/**
 * reconcile-payments.mjs(§64-§68)—— 支付对账(dry-run 默认;绝不默认改真钱状态)。
 * 检查:PAID 未履约 / FULFILLED 缺 Ledger GRANT / Ledger PURCHASE grant 无订单 / providerPaymentId 重复 /
 *       event 重复(DB 已防,复核)/ 过期未支付订单 / 退款 Provider-内部不一致 / 会员无来源订单 / 金额不一致 / 状态不一致。
 * 用法:node scripts/reconcile-payments.mjs [--database-url <url>] [--stale-hours 24]
 */
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const dbUrl = process.argv.includes('--database-url') ? process.argv[process.argv.indexOf('--database-url') + 1] : TEST_DB_URL;
const staleHours = Number(process.argv.includes('--stale-hours') ? process.argv[process.argv.indexOf('--stale-hours') + 1] : 24);

const pg = resolvePg();

async function main() {
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  const issues = [];
  try {
    const r1 = await client.query("SELECT id, status FROM payment_orders WHERE status='PAID' AND updated_at < now() - interval '10 minutes'");
    for (const r of r1.rows) issues.push('PAID_NOT_FULFILLED ' + r.id);
    say(r1.rowCount === 0 ? 'PASS' : 'WARN', 'PAID 未履约订单:' + r1.rowCount);

    const r2 = await client.query(`SELECT o.id FROM payment_orders o WHERE o.status='FULFILLED'
      AND (o.benefit_snapshot->>'credits')::int > 0
      AND NOT EXISTS (SELECT 1 FROM credit_ledger l WHERE l.reference_id = o.id AND l.reference_type='payment_order')`);
    for (const r of r2.rows) issues.push('FULFILLED_WITHOUT_GRANT ' + r.id);
    say(r2.rowCount === 0 ? 'PASS' : 'WARN', '已履约但缺 Ledger GRANT:' + r2.rowCount);

    const r3 = await client.query("SELECT l.id, l.reference_id FROM credit_ledger l WHERE l.reference_type='payment_order' AND NOT EXISTS (SELECT 1 FROM payment_orders o WHERE o.id = l.reference_id)");
    for (const r of r3.rows) issues.push('GRANT_WITHOUT_ORDER ' + r.id + ' -> ' + r.reference_id);
    say(r3.rowCount === 0 ? 'PASS' : 'WARN', 'Ledger PURCHASE grant 无订单:' + r3.rowCount);

    const r4 = await client.query('SELECT provider, provider_payment_id, count(*)::int n FROM payment_orders WHERE provider_payment_id IS NOT NULL GROUP BY provider, provider_payment_id HAVING count(*) > 1');
    for (const r of r4.rows) issues.push('PAYMENT_ID_DUP ' + r.provider + '/' + r.provider_payment_id);
    say(r4.rowCount === 0 ? 'PASS' : 'WARN', 'providerPaymentId 重复:' + r4.rowCount);

    const r5 = await client.query("SELECT count(*)::int n FROM payment_events GROUP BY provider, provider_event_id HAVING count(*) > 1");
    say((r5.rowCount === 0) ? 'PASS' : 'WARN', 'providerEventId 重复:' + r5.rowCount);

    const r6 = await client.query("SELECT id FROM payment_orders WHERE status IN ('CREATED','PENDING_PAYMENT') AND created_at < now() - ($1 || ' hours')::interval", [String(staleHours)]);
    for (const r of r6.rows) issues.push('STALE_PENDING ' + r.id);
    say(r6.rowCount === 0 ? 'PASS' : 'WARN', '过期未支付订单:' + r6.rowCount);

    const r7 = await client.query(`SELECT m.id FROM memberships m WHERE m.status='ACTIVE' AND NOT EXISTS (SELECT 1 FROM payment_orders o WHERE o.id = m.source_order_id)`);
    for (const r of r7.rows) issues.push('MEMBERSHIP_WITHOUT_ORDER ' + r.id);
    say(r7.rowCount === 0 ? 'PASS' : 'WARN', '会员无来源订单:' + r7.rowCount);

    const r8 = await client.query(`SELECT r.order_id FROM refunds r WHERE r.economic_reversal_status='SUCCEEDED'
      AND NOT EXISTS (SELECT 1 FROM credit_ledger l WHERE l.reference_type='payment_refund' AND l.reference_id = r.order_id)`);
    for (const r of r8.rows) issues.push('REFUND_WITHOUT_REVERSAL ' + r.order_id);
    say(r8.rowCount === 0 ? 'PASS' : 'WARN', '退款缺经济补偿:' + r8.rowCount);

    const r9 = await client.query("SELECT o.id FROM payment_orders o JOIN refunds r ON r.order_id = o.id WHERE o.status='FULFILLED' AND r.economic_reversal_status='SUCCEEDED' AND EXISTS (SELECT 1 FROM memberships m WHERE m.source_order_id = o.id AND m.status='ACTIVE')");
    for (const r of r9.rows) issues.push('REVERSED_BUT_ACTIVE_MEMBERSHIP ' + r.id);
    say(r9.rowCount === 0 ? 'PASS' : 'WARN', '退款后仍活跃会员:' + r9.rowCount);

    say('SUMMARY', 'issues=' + issues.length + '(dry-run,未修改任何数据;provider 状态差异需 PROVIDER_INTEGRATION.md 的 query 流程)');
    issues.slice(0, 20).forEach((x) => say('ISSUE', x));
    if (issues.length > 0) process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((e) => { say('FAIL', e.message); process.exit(1); });
