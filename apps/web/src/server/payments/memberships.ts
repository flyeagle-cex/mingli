/**
 * 会员(§26/§48-§52):固定期;role ≠ plan(§26);运行时计划由活跃会员推导(§50);
 * 过期确定性强:getPlanOfUser 侧按 now >= ends_at 判定,不依赖定时任务(§51)。
 */
import { getSqlDriver } from '../db/sql-driver.js';

export interface Membership {
  id: string;
  userId: string;
  planId: string;
  sourceOrderId: string;
  startedAt: string;
  endsAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
}

export async function getActiveMembership(userId: string): Promise<Membership | null> {
  const driver = getSqlDriver();
  // 惰性过期(§51):先标记已过期,再取最新活跃
  // 惰性过期只翻状态,不改 ends_at(ends_at 是审计事实;CHECK(ends_at>started_at) 不得破坏)
  await driver.query("UPDATE memberships SET status='EXPIRED' WHERE status='ACTIVE' AND ends_at <= now()");
  const rows = await driver.query(
    "SELECT * FROM memberships WHERE user_id = $1 AND status='ACTIVE' AND ends_at > now() ORDER BY ends_at DESC LIMIT 1",
    [userId],
  );
  return rows.length === 0 ? null : rowToMembership(rows[0] as Record<string, unknown>);
}

export async function listMemberships(userId: string, limit = 20): Promise<Membership[]> {
  const rows = await getSqlDriver().query('SELECT * FROM memberships WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2', [userId, limit]);
  return rows.map((r) => rowToMembership(r as Record<string, unknown>));
}

export async function revokeMembership(userId: string, reason: string): Promise<void> {
  await getSqlDriver().query(
    "UPDATE memberships SET status='REVOKED', revoked_reason=$2 WHERE user_id=$1 AND status='ACTIVE'",
    [userId, reason.slice(0, 200)],
  );
}

export async function membershipCounts(): Promise<{ active: number; expired: number; revoked: number }> {
  const rows = await getSqlDriver().query(
    "SELECT count(*) FILTER (WHERE status='ACTIVE')::int AS active, count(*) FILTER (WHERE status='EXPIRED')::int AS expired, count(*) FILTER (WHERE status='REVOKED')::int AS revoked FROM memberships",
  );
  const r = rows[0] as Record<string, unknown>;
  return { active: Number(r.active), expired: Number(r.expired), revoked: Number(r.revoked) };
}

function rowToMembership(r: Record<string, unknown>): Membership {
  return {
    id: String(r.id), userId: String(r.user_id), planId: String(r.plan_id), sourceOrderId: String(r.source_order_id),
    startedAt: String(r.started_at), endsAt: String(r.ends_at), status: r.status as Membership['status'],
  };
}
