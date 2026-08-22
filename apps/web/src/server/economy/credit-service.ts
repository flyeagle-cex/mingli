/**
 * CreditService(§16-§22):整数 credits;ledger = 经济真相(不可变),余额 = 投影。
 * - 所有余额变化与 ledger 条目同事务(§22);SELECT ... FOR UPDATE 并发保护(§42 无负余额);
 * - ledger 只 INSERT(§20);修正 = 补偿条目(REFUND/ADJUSTMENT);
 * - 匿名用户无钱包(§54:credit_accounts.user_id 是 users FK;调用方不应为匿名调用)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';

export interface LedgerEntry {
  id: string;
  userId: string;
  entryType: string;
  amount: number;
  balanceAfter: number;
  reason: string;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  actorUserId: string | null;
  createdAt: string;
}

export interface CreditAccount {
  userId: string;
  balance: number;
  reserved: number;
  updatedAt: string;
}

function uuid(prefix: string): string { return prefix + '-' + randomUUID(); }

async function ensureAccountTx(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, userId: string): Promise<void> {
  const rows = await q('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT (user_id) DO NOTHING RETURNING user_id', [userId]);
  void rows;
}

export async function getAccount(userId: string): Promise<CreditAccount> {
  const driver = getSqlDriver();
  await ensureAccountTx(driver.query.bind(driver), userId);
  const rows = await driver.query('SELECT user_id, balance, reserved, updated_at FROM credit_accounts WHERE user_id = $1', [userId]);
  if (rows.length === 0) return { userId, balance: 0, reserved: 0, updatedAt: new Date().toISOString() };
  const r = rows[0] as Record<string, unknown>;
  return { userId: String(r.user_id), balance: Number(r.balance), reserved: Number(r.reserved), updatedAt: String(r.updated_at) };
}

/** Admin/system grant(§50/§51):必须走 ledger;actor 审计。amount > 0。 */
export async function grantCredits(opts: { userId: string; amount: number; reason: string; actorUserId: string; idempotencyKey?: string }): Promise<LedgerEntry> {
  if (opts.amount <= 0) throw new Error('grant amount 必须 > 0');
  return getSqlDriver().transaction(async (q) => {
    await ensureAccountTx(q, opts.userId);
    const locked = await q('SELECT balance FROM credit_accounts WHERE user_id = $1 FOR UPDATE', [opts.userId]);
    if (locked.length === 0) throw new Error('credit account 不存在');
    const balance = Number((locked[0] as Record<string, unknown>).balance);
    const newBalance = balance + opts.amount;
    const entryId = uuid('led');
    const key = opts.idempotencyKey ?? 'grant:' + entryId;
    const rows = await q(
      `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
       VALUES ($1,$2,'GRANT',$3,$4,$5,'admin_grant',$6,$7,$8) RETURNING *`,
      [entryId, opts.userId, opts.amount, newBalance, opts.reason, entryId, key, opts.actorUserId],
    );
    await q('UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1', [opts.userId, newBalance]);
    return rowToEntry(rows[0] as Record<string, unknown>);
  });
}

export async function listLedger(userId: string, limit = 50): Promise<LedgerEntry[]> {
  const rows = await getSqlDriver().query('SELECT * FROM credit_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2', [userId, limit]);
  return rows.map((r) => rowToEntry(r as Record<string, unknown>));
}

function rowToEntry(r: Record<string, unknown>): LedgerEntry {
  return {
    id: String(r.id), userId: String(r.user_id), entryType: String(r.entry_type), amount: Number(r.amount),
    balanceAfter: Number(r.balance_after), reason: String(r.reason), referenceType: String(r.reference_type),
    referenceId: String(r.reference_id), idempotencyKey: String(r.idempotency_key),
    actorUserId: r.actor_user_id === null ? null : String(r.actor_user_id), createdAt: String(r.created_at),
  };
}
