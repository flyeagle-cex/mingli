/**
 * 原子履约(§44-§48):单事务 —— 锁订单 → 校验 → 8-C Ledger GRANT / 会员激活 → 标记 FULFILLED。
 * 恰好一次:GRANT 的 idempotency_key = 'payment:' + orderId,被 credit_ledger UNIQUE(user_id, idempotency_key) 硬保证(§44)。
 * Provider Adapter 绝不直接触碰 Ledger(§28)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';

export interface FulfillmentOutcome {
  fulfilled: boolean;
  reason: string;
}

export async function fulfillOrder(orderId: string): Promise<boolean> {
  const driver = getSqlDriver();
  return driver.transaction(async (q) => {
    const locked = await q('SELECT * FROM payment_orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (locked.length === 0) return false;
    const order = locked[0] as Record<string, unknown>;
    if (order.status !== 'PAID') {
      // 已履约 → 幂等成功;其他状态 → 拒绝
      return order.status === 'FULFILLED';
    }
    const benefit = (typeof order.benefit_snapshot === 'string' ? JSON.parse(order.benefit_snapshot) : order.benefit_snapshot) as { credits: number; membershipDays: number; planId: string | null };
    const userId = String(order.user_id);
    if (benefit.credits > 0) {
      // 8-C Ledger GRANT(§47):复用 credit_ledger;绝不建第二本账(§92)
      await q('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT (user_id) DO NOTHING', [userId]);
      const bal = await q('SELECT balance FROM credit_accounts WHERE user_id = $1 FOR UPDATE', [userId]);
      const newBalance = Number((bal[0] as Record<string, unknown>).balance) + benefit.credits;
      const entryId = 'led-' + randomUUID();
      await q(
        `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
         VALUES ($1,$2,'GRANT',$3,$4,$5,'payment_order',$6,$7,NULL)`,
        [entryId, userId, benefit.credits, newBalance, '购买 ' + String(order.sku), orderId, 'payment:' + orderId],
      );
      await q('UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1', [userId, newBalance]);
    }
    if (benefit.membershipDays > 0 && benefit.planId) {
      // 会员激活(§48):来源订单可追溯;延期策略见 memberships.ts(§49)
      await activateMembershipTx(q, {
        userId, planId: benefit.planId, days: benefit.membershipDays, sourceOrderId: orderId,
      });
    }
    await q("UPDATE payment_orders SET status='FULFILLED', fulfilled_at=now(), updated_at=now() WHERE id = $1 AND status='PAID'", [orderId]);
    return true;
  });
}

/** 会员激活(事务内复用版) */
async function activateMembershipTx(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, opts: {
  userId: string; planId: string; days: number; sourceOrderId: string;
}): Promise<void> {
  // 延期策略(§49):start = max(now, 现有最新未过期会员的 ends_at)
  const rows = await q("SELECT ends_at FROM memberships WHERE user_id = $1 AND status='ACTIVE' ORDER BY ends_at DESC LIMIT 1", [opts.userId]);
  const now = new Date();
  let start = now;
  if (rows.length > 0) {
    const latestEnd = new Date(String((rows[0] as Record<string, unknown>).ends_at));
    if (latestEnd > now) start = latestEnd;
  }
  const end = new Date(start.getTime() + opts.days * 24 * 3600 * 1000);
  const id = 'mem-' + randomUUID();
  await q(
    'INSERT INTO memberships (id, user_id, plan_id, source_order_id, started_at, ends_at, status) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (source_order_id) DO NOTHING',
    [id, opts.userId, opts.planId, opts.sourceOrderId, start.toISOString(), end.toISOString(), 'ACTIVE'],
  );
}
