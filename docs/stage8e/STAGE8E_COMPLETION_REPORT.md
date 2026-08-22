# Stage 8-E — Completion Report

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE8F**

(Provider Sandbox:BLOCKED_BY_EXTERNAL_CREDENTIAL;Live:NOT_RUN;Redis:BLOCKED_BY_ENVIRONMENT;退款政策/商业定价:POLICY_CONTENT_REQUIRED / CONFIGURABLE_PLACEHOLDER;周期调度:BLOCKED_BY_ENVIRONMENT —— 均无支付/经济正确性缺陷,§59/§60 如实标注,不隐藏 Warning。)

## Git State

- branch:stage8e-payment-operations(自 stage8d-real-payments 7f0b3d3 创建)
- commit:030a936
- tag:stage8e-payment-operations(annotated)
- base:stage8d-real-payments @ 7f0b3d3(tag stage8d-real-payments)
- main:7f817c3(untouched)
- working tree:clean(提交后)

## Architecture

- 唯一恢复入口 PaymentRecoveryService(§7 Case A-G;行锁 + 三层幂等;provider 不可用 ≠ 失败)
- 履约两阶段:PAID → FULFILLING(短事务)→ 经济效果 → FULFILLED(单事务);既有 GRANT 校验跳过
- 会员:用户级 advisory xact lock 串行化延期;惰性过期为正确性来源;role ≠ plan
- 退款:复用 8-D 枚举的完整状态机;幂等键/部分退款(总额≤实收)/crash 恢复/补偿恰一次
- 对账:18 项检查,dry-run 默认,repair 只调正式恢复 API;绝不直接改账
- MANUAL_REVIEW:队列/详情/6 个安全动作(无 set-credits/set-ends-at 入口)
- 可观测:DB 持久指标(计数/仪表/时长对)+ 8 条告警规则(发送 BLOCKED_BY_ENVIRONMENT)+ admin 运营面板
- 安全:webhook 加固(大小/Content-Type/软滥用观测)、DB-backed 限流、日志/审计脱敏、correlation id 全链路

## Schema(004_payment_operations.sql)

payment_orders(+correlation_id,+MANUAL_REVIEW 状态)/ payment_events(+correlation_id,+normalized_event)/ refunds(+correlation_id,+idempotency_key,-UNIQUE(order_id) 改部分退款,+provider_refund_id 唯一)/ 新表:payment_recovery_attempts、payment_operation_audit、manual_reviews(原因码去重唯一索引)、payment_metrics、payment_rate_limits。003 历史迁移未改动。

## Payment Recovery

- Case A(lost webhook):03 实测(provider SUCCESS → PAID → FULFILLED,恰 1 GRANT)
- Case B(crash after PAID):02/04 实测;05b 注入「GRANT 已存在」→ 跳过授信
- Case C(履约回滚重试):T4 实测(20 并发 FULFILLING 重试 → 恰 1 GRANT)
- Case D/E/F/G:28/19/20/PAYMENT_ID_CONFLICT 分支实测(MANUAL_REVIEW/状态保留)
- 并发:06 T3 20 并发 → 1 履约 + 19 no-op

## Membership Lifecycle

07 FREE→PRO / 08 延期 30d+30d / 09 100 重放恰 1 行 / 10 惰性过期回落 FREE / 11 role≠plan / T7 两笔并发链式延期确定性 / T6 20 并发恢复恰 1 行。

## Refund Lifecycle

12 请求→补偿→provider 恢复→REFUNDED(补偿恰 1)/ 12b 补偿丢失注入恢复恰 1 / 13 幂等重放同 refundId / T5 20 并发恰 1 行 1 效果 / 14 余额不足 MANUAL_REVIEW 无负余额 / 部分退款总额≤实收(事务 SUM 强制)。

## Reconciliation

18 项检查(R1-R18);17 检出 PAID_NOT_FULFILLED;18 --repair 修复 + 复查 exit 0;17c 故障矩阵 6 类异常(R2/R7/R10/R11/R13/R14)精确检出 + 清理后复检 exit 0。

## Manual Review

队列/详情/动作 API + /admin/payments/review UI;15 授权实测(匿名 403 / 普通用户 403 / admin 200);16 详情聚合(订单快照/SKU/事件/账本/会员/退款/恢复/审计)。

## Admin Security

requireAdmin 全路由;退款/恢复/审核动作 DB 限流;审计(payment_operation_audit)+ correlation id 全链路(24 实测);日志脱敏(25a 单元 + 25b 集成)。

## Observability

payment_metrics 表(29 项计数/仪表 + 5 组时长对);webhook 加固指标(收到/无效签名/重复/超限/畸形/突发);admin 运营面板;告警规则 8 条(PAYMENT_OBSERVABILITY.md;外部发送 BLOCKED_BY_ENVIRONMENT)。

## Security Hardening

26 超大 webhook 413 / 27 伪造签名 0 履约 / 内容类型 415 / 未预期事件 UNSUPPORTED_EVENT / PAYMENT_TEST_HARNESS 注入仅 sandbox+harness(生产 403)/ 33 secret scan 0 命中。

## Concurrency Results(真实 PostgreSQL)

T1 100 串行重放 → 1 事件 1 GRANT;T2 100 并发重放 → 1 事件 1 GRANT;T3 20 并发恢复 → 1 GRANT;T4 20 并发履约重试 → 1 GRANT;T5 20 并发同退款 → 1 行 1 效果;T6 20 并发会员恢复 → 1 行;T7 两笔会员订单并发 → 链式延期确定性。

## Crash Recovery Results(故障注入)

A crash-after-PAID(02/04)/ B crash-after-GRANT(05b)/ 补偿丢失(12b)/ FULFILLING 悬挂(T4)/ provider 成功+本地未落状态(12)全部恢复正确,无重复经济效果,audit 可追溯,对账复查 clean。

## Backup Restore

29 pg_dump → restore(55433)→ 10 表(orders/events/ledger/memberships/refunds/audit/recovery/manual_reviews/metrics/rate_limits)canonical 哈希双侧一致。

## Regression

- verify-stage8e:PASS 44 / FAIL 0 / BLOCKED_BY_EXTERNAL_CREDENTIAL 1 / BLOCKED_BY_ENVIRONMENT 1 / POLICY_CONTENT_REQUIRED 2 / NOT_RUN 1
- verify-stage8d:PASS 20 / FAIL 0(基线不回退)
- verify-stage8c:PASS 22/22(基线不回退)
- 全量回归:46 脚本 batch FAILED_COUNT 0 + stage8b(PASS 13/BLOCKED 1)+ 8c + 8d + 8e = 50 次运行全绿
- lint 0 / typecheck 0 / build 0 / diff-check 0 / secret scan 0

## Provider Verification Level

- Unit:PASS(本地 RSA 密钥对真实验签/伪造/篡改;恢复分支以 sandbox+TEST_HARNESS 注入口驱动,明确标注)
- Sandbox:BLOCKED_BY_EXTERNAL_CREDENTIAL(无商户凭证,不伪造)
- Live:NOT_RUN(绝不自动执行真实支付)

## Known Blockers

- BLOCKED_BY_EXTERNAL_CREDENTIAL:支付宝商户凭证缺失(createCheckout/query/refund/真实网关通知/退款查询)
- BLOCKED_BY_ENVIRONMENT:Redis(限流/缓存为 DB-backed 替代,边界已文档化);生产调度器未部署(定时对账为按需调用)
- POLICY_CONTENT_REQUIRED:退款政策(窗口/已消费折算/会员折算/部分退款/拒付);SKU 商业定价 CONFIGURABLE_PLACEHOLDER
- NOT_RUN:Provider Sandbox E2E / Live

## Deliverables

- migrations:004_payment_operations.sql
- modules(新增):recovery.ts、manual-reviews.ts、metrics.ts、audit.ts、config.ts、log.ts、log-redaction.ts、rate-limit.ts;重构:fulfillment.ts、refunds.ts、payment-events.ts、orders.ts、provider.ts、alipay-provider.ts
- routes(新增):api/admin/payments/recovery、refund/recover、stale、review、review/[id]、review/[id]/action;加固:checkout、webhook/alipay、refund、overview
- UI:admin/payments/review(队列)、admin/payments/review/[id](详情+动作)、admin 运营面板、billing 状态标签
- scripts:verify-stage8e.mjs(44 项)、reconcile-payments.mjs v2(18 检查)、tools/embedded-pg/cleanup-8e-test.mjs、check-8e-schema.mjs
- docs/stage8e:17 篇(EXECUTION_PLAN、BASELINE_AUDIT、RECOVERY_ARCHITECTURE、MEMBERSHIP_LIFECYCLE、REFUND_LIFECYCLE、RECONCILIATION、MANUAL_REVIEW_OPERATIONS、OBSERVABILITY、SECURITY_HARDENING、FAILURE_MATRIX、ECONOMIC_INVARIANTS、REFUND_POLICY_INTEGRATION_REQUIREMENTS、PROVIDER_SANDBOX_RUNBOOK、PRODUCTION_PAYMENT_RUNBOOK、DISASTER_RECOVERY、VERIFICATION_MATRIX、COMPLETION_REPORT)
- ADRs:ADR-031(Recovery & Reconciliation)/ ADR-032(Membership Lifecycle)/ ADR-033(Refund State Machine)
- .env.example:支付运营变量(PAYMENT_PROVIDER/RECOVERY_ENABLED/PENDING_STALE_MINUTES/PROVIDER_TIMEOUT_MS/RECONCILIATION_*/WEBHOOK_MAX_BYTES/MANUAL_REVIEW_THRESHOLD/TEST_HARNESS/RECONCILE_ADMIN_*)
- PROJECT_STATE.md / CHANGELOG.md:Stage 8-E 条目
