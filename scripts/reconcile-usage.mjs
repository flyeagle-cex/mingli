/**
 * reconcile-usage.mjs(Stage 8-C,§48/§49)—— 账本对账/悬空保留回收。
 * 检查:stale RESERVED / ledger-余额不一致 / 负余额 / 重复幂等 / usage 无 ledger / ledger 无 usage。
 * 默认 dry-run(只报告,绝不自动改余额);--execute 仅回收 stale RESERVED(补偿退款)。
 * 用法:node scripts/reconcile-usage.mjs [--database-url <url>] [--execute] [--stale-minutes 30]
 */
import { resolvePg, TEST_DB_URL, say } from './stage8b/lib.mjs';

const dbUrl = process.argv.includes('--database-url') ? process.argv[process.argv.indexOf('--database-url') + 1] : TEST_DB_URL;
const execute = process.argv.includes('--execute');
const staleMinutes = Number(process.argv.includes('--stale-minutes') ? process.argv[process.argv.indexOf('--stale-minutes') + 1] : 30);

const pg = resolvePg();

async function main() {
  const client = new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  const issues = [];
  try {
    // 1. stale RESERVED(§48)
    const stale = await client.query(
      "SELECT id, user_id, credits_reserved, reserved_at FROM usage_records WHERE status='RESERVED' AND reserved_at < now() - ($1 || ' minutes')::interval",
      [String(staleMinutes)],
    );
    if (stale.rowCount > 0) {
      for (const r of stale.rows) issues.push('STALE_RESERVED ' + r.id + ' credits=' + r.credits_reserved);
      if (execute) {
        for (const r of stale.rows) {
          await client.query('BEGIN');
          try {
            const locked = await client.query('SELECT * FROM usage_records WHERE id=$1 FOR UPDATE', [r.id]);
            if (locked.rows[0].status !== 'RESERVED') { await client.query('ROLLBACK'); continue; }
            await client.query("UPDATE usage_records SET status='RELEASED', released_at=now(), failure_code='reconcile:stale' WHERE id=$1", [r.id]);
            if (Number(r.credits_reserved) > 0) {
              const acc = await client.query('SELECT balance FROM credit_accounts WHERE user_id=$1 FOR UPDATE', [r.user_id]);
              const bal = Number(acc.rows[0].balance);
              await client.query("INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key) VALUES ('led-' || gen_random_uuid(), $1, 'REFUND', $2, $3, 'reconcile:stale', 'usage', $4, 'reconcile:' || $4)", [r.user_id, r.credits_reserved, bal + Number(r.credits_reserved), r.id]);
              await client.query('UPDATE credit_accounts SET balance=$2, updated_at=now() WHERE user_id=$1', [r.user_id, bal + Number(r.credits_reserved)]);
            }
            await client.query('COMMIT');
            say('PASS', '回收 stale RESERVED(退款):' + r.id);
          } catch (e) {
            await client.query('ROLLBACK');
            throw e;
          }
        }
      }
    } else say('PASS', '无 stale RESERVED');

    // 2. 余额 vs ledger 不一致(§21)
    const mism = await client.query(
      `SELECT a.user_id, a.balance, COALESCE(s.total,0) AS ledger_sum FROM credit_accounts a
       LEFT JOIN (SELECT user_id, sum(amount)::int AS total FROM credit_ledger GROUP BY user_id) s ON s.user_id = a.user_id
       WHERE a.balance <> COALESCE(s.total,0)`,
    );
    for (const r of mism.rows) issues.push('BALANCE_MISMATCH ' + r.user_id + ' balance=' + r.balance + ' ledger=' + r.ledger_sum);
    say(mism.rowCount === 0 ? 'PASS' : 'FAIL', '余额=ledger 投影校验(差异 ' + mism.rowCount + ' 个账户)');

    // 3. 负余额(§42)
    const neg = await client.query('SELECT user_id, balance FROM credit_accounts WHERE balance < 0');
    for (const r of neg.rows) issues.push('NEGATIVE_BALANCE ' + r.user_id);
    say(neg.rowCount === 0 ? 'PASS' : 'FAIL', '无负余额');

    // 4. 重复幂等键(§39;DB UNIQUE 已防,此处复核)
    const dup = await client.query('SELECT user_id, idempotency_key, count(*)::int n FROM usage_records GROUP BY user_id, idempotency_key HAVING count(*) > 1');
    for (const r of dup.rows) issues.push('DUPLICATE_IDEMPOTENCY ' + r.user_id + ' ' + r.idempotency_key);
    say(dup.rowCount === 0 ? 'PASS' : 'FAIL', '无重复幂等键');

    // 5. usage(credits_reserved>0)无对应 ledger / ledger USAGE 无 usage
    const ua = await client.query("SELECT u.id FROM usage_records u WHERE u.credits_reserved > 0 AND NOT EXISTS (SELECT 1 FROM credit_ledger l WHERE l.reference_id = u.id)");
    for (const r of ua.rows) issues.push('USAGE_WITHOUT_LEDGER ' + r.id);
    const la = await client.query("SELECT l.id FROM credit_ledger l WHERE l.entry_type='USAGE' AND NOT EXISTS (SELECT 1 FROM usage_records u WHERE u.id = l.reference_id)");
    for (const r of la.rows) issues.push('LEDGER_WITHOUT_USAGE ' + r.id);
    say((ua.rowCount === 0 && la.rowCount === 0) ? 'PASS' : 'FAIL', 'usage↔ledger 引用一致');

    say('SUMMARY', 'issues=' + issues.length + (execute ? '(已执行 stale 回收)' : '(dry-run,未修改任何数据)'));
    issues.slice(0, 20).forEach((x) => say('ISSUE', x));
    if (issues.some((x) => !x.startsWith('STALE_RESERVED')) ) process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((e) => { say('FAIL', e.message); process.exit(1); });
