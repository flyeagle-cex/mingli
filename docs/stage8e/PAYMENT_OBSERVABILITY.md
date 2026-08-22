# Payment Observability(支付可观测)

指标存储为 PostgreSQL 持久表(payment_metrics),无 Prometheus/Redis 依赖;多进程安全(PG 为共享真相,ON CONFLICT UPSERT)。告警规则消费 payment_metrics 与对账/表状态。

## payment_metrics 表

| 列 | 约束 | 说明 |
|---|---|---|
| name | TEXT PRIMARY KEY | 指标名(白名单见下) |
| kind | CHECK IN (counter, gauge, ms_sum, ms_count) | 类型 |
| value | BIGINT | counter=加;gauge=设;ms_sum/ms_count=时长累计对(avg=sum/count) |
| updated_at | TIMESTAMPTZ | — |

## 指标名全集(metrics.ts KNOWN)

counter:payments_created_total / payments_succeeded_total / payments_failed_total / fulfillments_total / fulfillment_failures_total / refunds_requested_total / refunds_succeeded_total / refunds_failed_total / webhooks_received_total / webhooks_invalid_signature_total / webhooks_duplicate_total / webhooks_oversized_total / webhooks_malformed_total / webhooks_burst_total / payment_recovery_attempt_total / payment_recovery_success_total。

gauge:payments_pending_total / reconciliation_mismatch_total / manual_review_open_total。

时长对(ms_sum + ms_count,5 对):checkout_create_duration_ms / webhook_processing_duration_ms / payment_to_fulfillment_duration_ms / refund_duration_ms / provider_query_duration_ms(recordDuration('checkout_create'|'webhook_processing'|'payment_to_fulfillment'|'refund'|'provider_query'))。

## 计数点

| 指标 | 递增位置 |
|---|---|
| payments_created_total / checkout_create_duration_ms | checkout route(POST /api/payments/checkout) |
| webhooks_* / webhook_processing_duration_ms | webhook route + payment-events(processProviderNotification) |
| payments_succeeded_total / payments_failed_total | payment-events(PAYMENT_SUCCEEDED 履约 / PAYMENT_CLOSED·FAILED) |
| fulfillments_total / fulfillment_failures_total / payment_to_fulfillment_duration_ms | fulfillment.ts |
| refunds_* / refund_duration_ms | refunds.ts(requestRefund / recoverRefund) |
| payment_recovery_* / provider_query_duration_ms | recovery.ts(queryProviderStatus / recoverOrder) |
| payments_pending_total / manual_review_open_total | admin overview + admin page(setGauge + refreshManualReviewGauge) |
| reconciliation_mismatch_total | scripts/reconcile-payments.mjs(gauge=issues.length) |

指标失败绝不阻断支付(incrMetric/setGauge 内部 try/catch)。

## 管理端点

- GET /api/admin/payments/overview:testMode / paymentEnabled / orders(按状态计数)/ memberships(active/expired/revoked)/ refunds(按状态)/ webhook{invalidSignatures, failedPermanent, retryable} / recovery{attempts, fulfilled, manualReview} / manualReview{open, resolved} / metrics(全量 name→{kind,value,updatedAt})/ note(金额口径 + 真实支付 BLOCKED 声明)。
- /admin(页)「支付运营(Stage 8-E · Payment Operations)」面板:恢复(成功/尝试)、人工审核待处理、审计记录、履约(成功/失败)、Webhook(收到/无效签名)、退款(请求/成功)、对账异常(最近)、支付创建总数。

## Alert Rules(≥8 条)

| # | 告警 | 检查/指标源 | 建议阈值 | 响应 |
|---|---|---|---|---|
| R1 | 支付成功但未履约 | reconcile R1 PAID_NOT_FULFILLED + payments_succeeded_total 与 fulfillments_total 差 | PAID 未履约数 > 0 | recover-order(reconcile --repair 或 admin recovery) |
| R2 | 履约失败激增 | fulfillment_failures_total 短窗增量 | 5min 增量 > N | 查 payment_events / credit_ledger / 恢复 |
| R3 | 无效 webhook 签名激增 | webhooks_invalid_signature_total | 短窗激增 | 核查 ALIPAY_PUBLIC_KEY 轮换 / 疑似攻击 |
| R4 | 退款失败激增 | refunds_failed_total | 短窗增量 > N | recoverRefund / 人工核对 |
| R5 | 对账异常 > 0 | reconciliation_mismatch_total(gauge) | value > 0 | 跑 reconcile dry-run 看 ISSUE 明细,分类处置 |
| R6 | 人工审核积压 | manual_review_open_total(gauge)+ manual_reviews 表 | open 数持续上升 / 滞留 > PAYMENT_MANUAL_REVIEW_THRESHOLD(默认 7d) | 处理审核队列 |
| R7 | stale 已付/挂起订单 | reconcile R11 STALE_PENDING / R12 STALE_FULFILLING | FULFILLING > 10min / PENDING > 24h | recoverStaleOrders / admin stale |
| R8 | provider 可用性退化 | provider_query_duration_ms + payment_recovery_attempts(provider_result=UNAVAILABLE) | 查询耗时接近 PAYMENT_PROVIDER_TIMEOUT_MS / UNAVAILABLE 增多 | 核查凭证/网关,状态保留(不可用不等于失败) |

辅助观测:webhooks_oversized_total / webhooks_burst_total(滥用软观测)、webhooks_duplicate_total(重试风暴)、reconcile R17 EVENT_NOT_PROCESSED(事件滞留 30min)。

## 如实边界

- 指标存储为 PG-backed(无 Prometheus);聚合/视图由 getMetrics + 管理端点提供。
- 告警投递(paging/email)未实现 —— 规则/配置/阈值本文档化 PASS,发送通道 BLOCKED_BY_ENVIRONMENT。
- 定时采集/定时对账调度未部署 —— 周期触发 BLOCKED_BY_ENVIRONMENT;对账脚本按需执行,指标在脚本运行时更新。