/**
 * 事务内 credit 操作(供 credit-service / usage-service 共用,§22)。
 */
import { randomUUID } from 'node:crypto';

export async function ensureAccountTxLocal(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, userId: string): Promise<void> {
  await q('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT (user_id) DO NOTHING', [userId]);
}

export async function debitCreditsTx(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, opts: { userId: string; amount: number; referenceId: string; reason: string }): Promise<void> {
  if (opts.amount <= 0) throw new Error('debit amount 必须 > 0');
  const locked = await q('SELECT balance FROM credit_accounts WHERE user_id = $1 FOR UPDATE', [opts.userId]);
  if (locked.length === 0) throw new Error('credit account 不存在');
  const balance = Number((locked[0] as Record<string, unknown>).balance);
  if (balance < opts.amount) throw new Error('INSUFFICIENT_CREDITS');
  const newBalance = balance - opts.amount;
  const entryId = 'led-' + randomUUID();
  await q(
    `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
     VALUES ($1,$2,'USAGE',$3,$4,$5,'usage',$6,$7,NULL)`,
    [entryId, opts.userId, -opts.amount, newBalance, opts.reason, opts.referenceId, 'usage:' + entryId],
  );
  await q('UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1', [opts.userId, newBalance]);
}

export async function refundCreditsTx(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, opts: { userId: string; amount: number; referenceId: string; reason: string }): Promise<void> {
  if (opts.amount <= 0) throw new Error('refund amount 必须 > 0');
  const locked = await q('SELECT balance FROM credit_accounts WHERE user_id = $1 FOR UPDATE', [opts.userId]);
  if (locked.length === 0) throw new Error('credit account 不存在');
  const balance = Number((locked[0] as Record<string, unknown>).balance);
  const newBalance = balance + opts.amount;
  const entryId = 'led-' + randomUUID();
  await q(
    `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
     VALUES ($1,$2,'REFUND',$3,$4,$5,'usage',$6,$7,NULL)`,
    [entryId, opts.userId, opts.amount, newBalance, opts.reason, opts.referenceId, 'refund:' + entryId],
  );
  await q('UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1', [opts.userId, newBalance]);
}
