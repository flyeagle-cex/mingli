# Payment Reconciliation(Stage 8-E)

scripts/reconcile-payments.mjs(§16/§17/§18):dry-run 默认;repair 只复用正式 domain service。

## 检查项(18 项)

| 码 | 检查 | 分类 | 建议动作 |
|---|---|---|---|
| R1 PAID_NOT_FULFILLED | 本地已确认支付但未履约 | AUTO_RECOVERABLE | recover-order |
| R2 FULFILLED_WITHOUT_GRANT | credit 订单履约但缺 GRANT | MANUAL_REVIEW_REQUIRED | manual-review |
| R3 GRANT_WITHOUT_ORDER | GRANT 引用不存在的订单 | MANUAL_REVIEW_REQUIRED | manual-review |
| R4 GRANT_ORDER_INELIGIBLE | GRANT 金额与快照不符/订单状态不符 | MANUAL_REVIEW_REQUIRED | manual-review |
| R5 PAYMENT_ID_DUP | providerPaymentId 关联多订单 | MANUAL_REVIEW_REQUIRED | manual-review |
| R6 EVENT_ID_DUP_ANOMALY | providerEventId 重复(唯一约束失效信号) | INFORMATIONAL | investigate |
| R7 REFUND_SUCCEEDED_NO_LEDGER | 退款成功但缺 REFUND 补偿 | MANUAL_REVIEW_REQUIRED | manual-review |
| R8 REFUND_LEDGER_WITHOUT_REFUND | 补偿存在但无成功退款行 | MANUAL_REVIEW_REQUIRED | manual-review |
| R9 MEMBERSHIP_ORDER_MISSING_ENTITLEMENT | 会员订单履约但缺会员行 | AUTO_RECOVERABLE | recover-order |
| R10 MEMBERSHIP_EXTENSION_MISMATCH | 延期与 SKU 时长链式不符(容差 48h) | MANUAL_REVIEW_REQUIRED | manual-review |
| R11 STALE_PENDING | PENDING 超过 stale-hours(默认 24h) | INFORMATIONAL | stale-recovery |
| R12 STALE_FULFILLING | FULFILLING 超过 10min | AUTO_RECOVERABLE | recover-order |
| R13 PROCESSED_AMOUNT_MISMATCH | 已处理事件金额与订单不符 | MANUAL_REVIEW_REQUIRED | manual-review |
| R14 PROCESSED_CURRENCY_MISMATCH | 已处理事件币种与订单不符 | MANUAL_REVIEW_REQUIRED | manual-review |
| R15 SKU_SNAPSHOT_MISMATCH | 订单快照与目录版本行不符 | MANUAL_REVIEW_REQUIRED | manual-review |
| R16 MANUAL_REVIEW_STUCK | 人工审核滞留超过阈值(默认 7d) | INFORMATIONAL | review-queue |
| R17 EVENT_NOT_PROCESSED | 事件 RECEIVED/VERIFIED/PROCESSING 滞留 30min | INFORMATIONAL | webhook-retry |
| R18 REFUNDED_BUT_ACTIVE_MEMBERSHIP | 退款补偿成功但会员仍活跃(8-D 遗留检查) | MANUAL_REVIEW_REQUIRED | manual-review |

输出格式:CODE | severity | classification | order | user | provider | action;对账异常数写入 payment_metrics.reconciliation_mismatch_total(gauge)。

## Repair 策略(§17)

- --repair 仅对 AUTO_RECOVERABLE 项调 POST /api/admin/payments/recovery(正式恢复服务,需要 admin 会话:PAYMENT_RECONCILE_ADMIN_SESSION 或 ADMIN_EMAIL/PASSWORD 登录);
- MANUAL_REVIEW_REQUIRED / INFORMATIONAL 项保持原状,等待人工;
- 对账绝不直接 UPDATE balance / ends_at / INSERT grant(E11);修复路径的 audit 行可追溯。

## 周期执行(§18)

脚本按需/定时调用(PAYMENT_RECONCILIATION_ENABLED + INTERVAL 配置);本环境无生产调度器 → 周期调度 BLOCKED_BY_ENVIRONMENT,脚本可安全重复执行(只读 dry-run + 幂等 repair)。安全锁:PG 行锁/幂等约束,不依赖外部锁服务。

## 退出码

0 = 无问题(verify-stage8d 内部依赖);1 = 存在问题(dry-run 或 repair 后仍有);2 = repair 缺 admin 会话。
