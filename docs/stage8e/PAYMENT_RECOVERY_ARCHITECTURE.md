# Payment Recovery Architecture(Stage 8-E)

统一恢复入口 apps/web/src/server/payments/recovery.ts(PaymentRecoveryService)。目标:支付系统长期运行中,webhook 丢失 / 应用 crash / 事件重复 / 订单卡住 / 对账异常时,系统能自动发现、安全恢复、不重复产生经济效果、无法安全自动处理时进 MANUAL_REVIEW。

## 恢复入口与触发

| 触发 | Trigger 枚举 | 路径 |
|---|---|---|
| 对账修复 | RECONCILE | scripts/reconcile-payments.mjs --repair(调 POST /api/admin/payments/recovery) |
| stale 扫描 | STALE_JOB / MANUAL | recoverStaleOrders(阈值 PAYMENT_PENDING_STALE_MINUTES,默认 60 分钟) |
| 人工审核动作 | MANUAL | POST /api/admin/payments/review/[id]/action(REFRESH_PROVIDER_STATUS / RETRY_FULFILLMENT) |
| 管理员直连 | ADMIN | POST /api/admin/payments/recovery |

## 状态分派(§7 Case A-G)

recoverOrder(orderId) 分支:
- FULFILLED → NOOP_ALREADY_FULFILLED(attempt 记录;Case D:保留已知本地状态);
- REFUNDED/REFUND_PENDING/CANCELLED/EXPIRED/FAILED/MANUAL_REVIEW → NOOP_TERMINAL;
- PAID / FULFILLING → fulfillOrder 续履约(Case B/C);经济冲突(FulfillmentConflictError)→ MANUAL_REVIEW(ECONOMIC_CONFLICT);
- CREATED / PENDING_PAYMENT → provider 查询(强制超时 PAYMENT_PROVIDER_TIMEOUT_MS):
  - SUCCESS → 校验矩阵(金额/币种/支付ID冲突)→ PAID(短事务,audit+attempt)→ fulfillOrder → FULFILLED(Case A);
  - FAILED/CLOSED → markFailed(终态;audit);
  - PENDING/UNKNOWN → 保留 + PROVIDER_PENDING;
  - UNAVAILABLE(凭证缺失/超时/网关故障)→ 保留 + PROVIDER_UNAVAILABLE(§28:不可用 ≠ 失败)。

## 并发安全(§8)

- 同订单全部恢复/履约经 SELECT ... FOR UPDATE(payment_orders 行锁)串行化;
- 履约三层幂等(providerEventId / providerPaymentId / Ledger GRANT idempotency_key)原样保留(8-D 冻结);
- 会员延期另有用户级 pg_advisory_xact_lock(hashtextextended('membership:' 拼接 userId, 0))(T7 链式延期确定性);
- 每次恢复落一行 payment_recovery_attempts(trigger/provider_result/outcome/detail/correlation)——可审计、可复现。
- 实测:T3 20 并发 recovery → 1 GRANT;T4 20 并发履约重试 → 1 GRANT;T6 20 并发会员恢复 → 1 会员行。

## 履约两阶段(fulfillment.ts)

1. txn1:PAID → FULFILLING(短事务,只锁行改状态);
2. txn2:FULFILLING → 经济效果 → FULFILLED(单事务)。

崩溃窗口:
- txn1 与 txn2 之间 → 订单 FULFILLING,无经济效果 → 恢复重跑(状态守卫接受 FULFILLING);
- txn2 内部 → 全回滚,无半条经济效果;
- 故障注入「GRANT 已存在但订单未 FULFILLED」→ txn2 先查既有 GRANT(金额一致 → 跳过授信;不一致 → FulfillmentConflictError → MANUAL_REVIEW)。

## Stale 检测(§9)

recoverStaleOrders({staleMinutes, limit}):查找 status IN (CREATED, PENDING_PAYMENT) 且 updated_at <= now()-阈值 的订单,逐个 recoverOrder(trigger=STALE_JOB)。阈值由 PAYMENT_PENDING_STALE_MINUTES 配置(默认 60 分钟),不硬编码。对账 R11(24h,信息级)+ R12(FULFILLING 10min,可自动恢复)互补。

## 测试注入口(如实声明)

admin recovery/refund-recover 端点仅在 PAYMENT_MODE=sandbox 且 PAYMENT_TEST_HARNESS=1 时接受 providerResult 注入(用于验证 Case A/E/F/G 与退款恢复分支)。生产代码路径绝不读取该注入(否则 403)。真实 provider 查询仍为 BLOCKED_BY_EXTERNAL_CREDENTIAL,验签为 UNIT 级真实 RSA2。

## 审计与指标

- payment_recovery_attempts:每次尝试一行;
- payment_operation_audit:recovery_fulfilled / recovery_marked_paid / recovery_to_manual_review / recovery_amount_mismatch / recovery_currency_mismatch / recovery_payment_id_conflict / recovery_provider_terminal;
- 指标:payment_recovery_attempt_total / payment_recovery_success_total / provider_query_duration_ms。
