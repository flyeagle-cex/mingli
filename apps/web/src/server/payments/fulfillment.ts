/**
 * 原子履约(§44-§48;Stage 8-E 强化 §7/§8/§35/§36)—— 两阶段:
 *   txn1:PAID → FULFILLING(短事务;崩溃后恢复入口即 FULFILLING,§7 Case B)
 *   txn2:FULFILLING → 经济效果(Ledger GRANT / 会员激活)→ FULFILLED(单事务)
 * 恰好一次:
 *   - GRANT idempotency_key = 'payment:' + orderId,credit_ledger UNIQUE(user_id, idempotency_key) 硬保证;
 *   - 崩溃后重试:先查既有 GRANT,存在且金额一致 → 跳过授信,绝不二次授信(E1/E3);
 *   - 会员:UNIQUE(source_order_id) + ON CONFLICT DO NOTHING;延期经用户级 advisory xact lock 串行化(T6/T7);
 * Provider Adapter 绝不直接触碰 Ledger(§28)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { incrMetric, recordDuration } from './metrics.js';
import { paymentLog } from './log.js';

/** 经济冲突(既有 GRANT 与本单不一致)—— 恢复层转入 MANUAL_REVIEW */
export class FulfillmentConflictError extends Error {
  constructor(message: string) { super(message); this.name = 'FulfillmentConflictError'; }
}

export async function fulfillOrder(orderId: string): Promise<boolean> {
  const driver = getSqlDriver();
  // ---- 阶段 1:PAID → FULFILLING ----
  const advance = await driver.transaction(async (q) => {
    const locked = await q('SELECT status FROM payment_orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (locked.length === 0) return 'MISSING' as const;
    const status = String((locked[0] as Record<string, unknown>).status);
    if (status === 'FULFILLED') return 'ALREADY' as const;
    if (status === 'FULFILLING') return 'ADVANCED' as const;
    if (status !== 'PAID') return 'DENIED' as const;
    await q("UPDATE payment_orders SET status='FULFILLING', updated_at=now() WHERE id=$1", [orderId]);
    return 'ADVANCED' as const;
  });
  if (advance === 'MISSING') return false;
  if (advance === 'ALREADY') return true;
  if (advance === 'DENIED') {
    // 竞争窗口后重查:可能已被并发完成
    const rows = await driver.query('SELECT status FROM payment_orders WHERE id=$1', [orderId]);
    return rows.length > 0 && String((rows[0] as Record<string, unknown>).status) === 'FULFILLED';
  }

  // ---- 阶段 2:FULFILLING → 经济效果 → FULFILLED ----
  try {
    const ok = await driver.transaction(async (q) => {
      const locked = await q('SELECT * FROM payment_orders WHERE id = $1 FOR UPDATE', [orderId]);
      if (locked.length === 0) return false;
      const order = locked[0] as Record<string, unknown>;
      if (order.status === 'FULFILLED') return true;
      if (order.status !== 'FULFILLING') return false;
      const benefit = (typeof order.benefit_snapshot === 'string' ? JSON.parse(order.benefit_snapshot) : order.benefit_snapshot) as { credits: number; membershipDays: number; planId: string | null };
      const userId = String(order.user_id);
      if (benefit.credits > 0) {
        // 崩溃恢复幂等(§7 Case B / §36 E1):既有 GRANT 存在 → 校验一致后跳过;不一致 → 经济冲突
        const existing = await q('SELECT entry_type, amount FROM credit_ledger WHERE user_id=$1 AND idempotency_key=$2', [userId, 'payment:' + orderId]);
        if (existing.length > 0) {
          const ex = existing[0] as Record<string, unknown>;
          if (String(ex.entry_type) !== 'GRANT' || Number(ex.amount) !== benefit.credits) {
            throw new FulfillmentConflictError('GRANT 已存在且与本单不一致: ' + orderId);
          }
        } else {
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
      }
      if (benefit.membershipDays > 0 && benefit.planId) {
        await activateMembershipTx(q, { userId, planId: benefit.planId, days: benefit.membershipDays, sourceOrderId: orderId });
      }
      await q("UPDATE payment_orders SET status='FULFILLED', fulfilled_at=now(), updated_at=now() WHERE id = $1 AND status='FULFILLING'", [orderId]);
      return true;
    });
    if (ok) {
      await incrMetric('fulfillments_total', 1);
      const o = await driver.query('SELECT paid_at, fulfilled_at FROM payment_orders WHERE id=$1', [orderId]);
      if (o.length > 0) {
        const r0 = o[0] as Record<string, unknown>;
        if (r0.paid_at && r0.fulfilled_at) {
          const ms = new Date(String(r0.fulfilled_at)).getTime() - new Date(String(r0.paid_at)).getTime();
          if (ms >= 0) await recordDuration('payment_to_fulfillment', ms);
        }
      }
    }
    return ok;
  } catch (e) {
    await incrMetric('fulfillment_failures_total', 1);
    paymentLog('fulfillment_failed', { orderId, error: (e as Error).message });
    if (e instanceof FulfillmentConflictError) throw e; // 恢复层转入 MANUAL_REVIEW
    return false; // FULFILLING 保留,recovery 可重试(§7 Case C)
  }
}

/** 会员激活(事务内;用户级 advisory xact lock 串行化延期,§8/§10.2) */
async function activateMembershipTx(q: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, opts: {
  userId: string; planId: string; days: number; sourceOrderId: string;
}): Promise<void> {
  // 同一用户的所有会员延期串行:两个不同合法订单并发 → 第二个读到第一个的新 ends_at → 各自延期(T7);
  // 同一订单 replay → UNIQUE(source_order_id) ON CONFLICT DO NOTHING → 不重复延期(E7)
  await q("SELECT pg_advisory_xact_lock(hashtextextended('membership:' || $1, 0))", [opts.userId]);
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
