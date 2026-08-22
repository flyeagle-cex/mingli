/**
 * Stage 8-E 支付操作审计(§22)—— actor/action/target/before/after/reason/correlation。
 * 审计只是审计,不是经济真相(credit_ledger 仍是 credits truth)。
 * 敏感信息写入前经 sanitizeReason 脱敏;actor 只存 user id 不存邮箱。
 */
import { getSqlDriver } from '../db/sql-driver.js';
import { randomUUID } from 'node:crypto';
import { sanitizeReason } from './log-redaction.js';

export interface AuditEntry {
  actorUserId: string | null;
  actorType: 'admin' | 'system' | 'user';
  action: string;
  targetType: 'ORDER' | 'REFUND' | 'MEMBERSHIP' | 'MANUAL_REVIEW' | 'RECOVERY';
  targetId: string;
  beforeState: string;
  afterState: string;
  reason: string;
  correlationId: string | null;
}

type TxQ = (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/** 事务内审计(与 domain 操作同事务,§35) */
export async function recordAuditTx(q: TxQ, e: AuditEntry): Promise<void> {
  await q(
    'INSERT INTO payment_operation_audit (id, actor_user_id, actor_type, action, target_type, target_id, before_state, after_state, reason, correlation_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    ['aud-' + randomUUID(), e.actorUserId, e.actorType, e.action.slice(0, 100), e.targetType, e.targetId,
     e.beforeState.slice(0, 100), e.afterState.slice(0, 100), sanitizeReason(e.reason), e.correlationId],
  );
}

/** 独立审计(非事务场景;失败不阻断业务) */
export async function recordAudit(e: AuditEntry): Promise<void> {
  try {
    await getSqlDriver().query(
      'INSERT INTO payment_operation_audit (id, actor_user_id, actor_type, action, target_type, target_id, before_state, after_state, reason, correlation_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      ['aud-' + randomUUID(), e.actorUserId, e.actorType, e.action.slice(0, 100), e.targetType, e.targetId,
       e.beforeState.slice(0, 100), e.afterState.slice(0, 100), sanitizeReason(e.reason), e.correlationId],
    );
  } catch {
    /* 审计写失败不阻断业务 */
  }
}

export async function listAudit(opts: { targetType?: string; targetId?: string; correlationId?: string; limit?: number }): Promise<Array<Record<string, unknown>>> {
  const rows = await getSqlDriver().query(
    'SELECT * FROM payment_operation_audit WHERE ($1::text IS NULL OR target_type=$1) AND ($2::text IS NULL OR target_id=$2) AND ($3::text IS NULL OR correlation_id=$3) ORDER BY created_at DESC LIMIT $4',
    [opts.targetType ?? null, opts.targetId ?? null, opts.correlationId ?? null, opts.limit ?? 100],
  );
  return rows.map((r) => r as Record<string, unknown>);
}
