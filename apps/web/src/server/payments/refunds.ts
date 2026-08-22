/**
 * 退款(§54-§62):admin-only;Provider 退款 + 经济补偿分离;旧 Ledger 不修改(补偿条目);
 * Credit 场景:余额 >= 该笔 GRANT → 自动 reversal;否则 MANUAL_REVIEW(绝不产生负余额,§57/§58)。
 * 会员场景:撤销会员 + Provider 退款;复杂情况 MANUAL_REVIEW(§59)。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { getOrder, markRefunded, markRefundPending } from './orders.js';
import { getActiveMembership, revokeMembership } from './memberships.js';
import { alipayProvider } from './alipay-provider.js';

export interface RefundOutcome {
  refundId: string;
  orderStatus: string;
  refundStatus: string;
  economicReversal: 'SUCCEEDED' | 'NOT_APPLICABLE' | 'MANUAL_REVIEW';
  providerRefund: 'SUCCEEDED' | 'BLOCKED_BY_EXTERNAL_CREDENTIAL' | 'NOT_ATTEMPTED';
}

export async function requestRefund(opts: { orderId: string; adminUserId: string; reason: string }): Promise<RefundOutcome> {
  const driver = getSqlDriver();
  const order = await getOrder(opts.orderId);
  if (!order) throw new Error('订单不存在');
  if (!['PAID', 'FULFILLED'].includes(order.status)) throw new Error('订单状态不可退款: ' + order.status);

  return driver.transaction(async (q) => {
    const existing = await q('SELECT * FROM refunds WHERE order_id = $1', [opts.orderId]);
    if (existing.length > 0) {
      const r = existing[0] as Record<string, unknown>;
      return {
        refundId: String(r.id), orderStatus: String(r.status), refundStatus: String(r.status),
        economicReversal: r.economic_reversal_status as RefundOutcome['economicReversal'],
        providerRefund: 'NOT_ATTEMPTED' as const,
      };
    }
    const refundId = 'rf-' + randomUUID();
    let economicReversal: RefundOutcome['economicReversal'] = 'NOT_APPLICABLE';
    const benefit = order.benefitSnapshot;

    if (benefit.credits > 0) {
      // 可归属余额检查(§58):当前余额 >= 本笔 GRANT → 安全 reversal;否则 MANUAL_REVIEW
      await q('INSERT INTO credit_accounts (user_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT (user_id) DO NOTHING', [order.userId]);
      const bal = await q('SELECT balance FROM credit_accounts WHERE user_id = $1 FOR UPDATE', [order.userId]);
      const balance = Number((bal[0] as Record<string, unknown>).balance);
      if (balance >= benefit.credits) {
        const newBalance = balance - benefit.credits;
        const entryId = 'led-' + randomUUID();
        await q(
          `INSERT INTO credit_ledger (id, user_id, entry_type, amount, balance_after, reason, reference_type, reference_id, idempotency_key, actor_user_id)
           VALUES ($1,$2,'REFUND',$3,$4,$5,'payment_refund',$6,$7,$8)`,
          [entryId, order.userId, -benefit.credits, newBalance, '退款 ' + order.sku, order.id, 'refund:' + order.id, opts.adminUserId],
        );
        await q('UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1', [order.userId, newBalance]);
        economicReversal = 'SUCCEEDED';
      } else {
        economicReversal = 'MANUAL_REVIEW';
      }
    }
    if (benefit.membershipDays > 0) {
      const active = await getActiveMembership(order.userId);
      if (active) {
        await revokeMembership(order.userId, '退款 ' + opts.orderId);
        economicReversal = economicReversal === 'SUCCEEDED' ? 'SUCCEEDED' : 'MANUAL_REVIEW';
      }
    }

    const status = economicReversal === 'MANUAL_REVIEW' ? 'MANUAL_REVIEW' : 'REFUND_REQUESTED';
    // 经济补偿状态枚举与退款状态分离:MANUAL_REVIEW 表示待人工,补偿尚未执行(NOT_STARTED)
    const econStatus = economicReversal === 'MANUAL_REVIEW' ? 'NOT_STARTED' : economicReversal;
    await q(
      `INSERT INTO refunds (id, order_id, user_id, admin_user_id, reason, amount_minor, status, economic_reversal_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [refundId, order.id, order.userId, opts.adminUserId, opts.reason.slice(0, 200), order.amountMinor, status, econStatus],
    );
    await markRefundPending(order.id);

    // Provider 真实退款:凭证缺失 → 如实标注 BLOCKED(§61);不退钱只做内部补偿的路径不存在(§54)
    let providerRefund: RefundOutcome['providerRefund'] = 'NOT_ATTEMPTED';
    if (status !== 'MANUAL_REVIEW') {
      try {
        await alipayProvider.createRefund(order.id, order.amountMinor, opts.reason);
        providerRefund = 'SUCCEEDED';
        await q("UPDATE refunds SET status='REFUNDED', provider_refund_id='provider-' || $1, updated_at=now() WHERE id=$2", [refundId, refundId]);
        await markRefunded(order.id);
      } catch {
        providerRefund = 'BLOCKED_BY_EXTERNAL_CREDENTIAL';
        await q("UPDATE refunds SET status='REFUND_PENDING', updated_at=now() WHERE id=$1", [refundId]);
      }
    }
    return { refundId, orderStatus: status, refundStatus: status, economicReversal, providerRefund };
  });
}

export async function listRefunds(limit = 50): Promise<Array<Record<string, unknown>>> {
  const rows = await getSqlDriver().query('SELECT * FROM refunds ORDER BY created_at DESC LIMIT $1', [limit]);
  return rows.map((r) => r as Record<string, unknown>);
}

export async function refundCounts(): Promise<Record<string, number>> {
  const rows = await getSqlDriver().query('SELECT status, count(*)::int n FROM refunds GROUP BY status');
  const out: Record<string, number> = {};
  for (const r of rows as Array<Record<string, unknown>>) out[String(r.status)] = Number(r.n);
  return out;
}
