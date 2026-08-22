# Stage 8-E 执行计划(计划 vs 执行)

Git 基线:stage8e-payment-operations 自 stage8d-real-payments @ 7f0b3d3 切出(实测:当前分支 tip 仍为 7f0b3d3,8-E 增量工作在其上未提交)。8-D 已交付支付宝 Primary + RSA2 验签 Webhook + 事件/支付/履约三层幂等 + 恰好一次履约至不可变 credit_ledger;8-E 在此之上构建支付运营层,不重做 8-D 已验证的验签/履约核心。

## 计划 vs 执行

| # | 计划步骤 | 执行状态 | 落地产物 |
|---|---|---|---|
| 1 | Audit(能力盘点) | 完成 | ECONOMIC_INVARIANTS.md / PAYMENT_FAILURE_MATRIX.md |
| 2 | ADR | 完成 | ADR-031(恢复/对账)/ ADR-032(会员生命周期)/ ADR-033(退款状态机) |
| 3 | 迁移 004 | 完成 | 004_payment_operations.sql(增量列 + 5 新表 + 幂等唯一索引) |
| 4 | 恢复服务 | 完成 | recovery.ts(PaymentRecoveryService,Case A-G) |
| 5 | 会员生命周期 | 完成 | memberships.ts + fulfillment.ts(advisory-xact-lock 串行化延期 + 惰性过期) |
| 6 | 退款状态机 | 完成 | refunds.ts(状态机 + 部分退款 + recoverRefund) |
| 7 | 对账 | 完成 | scripts/reconcile-payments.mjs(18 项,dry-run 默认,--repair 走 admin API) |
| 8 | 人工审核 | 完成 | manual-reviews.ts + /admin/payments/review UI + 队列/详情/action API |
| 9 | 可观测/安全 | 完成 | metrics.ts + rate-limit.ts + log-redaction.ts + webhook 加固 |
| 10 | verify-stage8e | 待运行 | scripts/verify-stage8e.mjs(01..33 + T1-T7 + BLOCKED/POLICY/NOT_RUN 标注) |
| 11 | 回归(8-C/8-D) | 待运行 | verify-stage8c / verify-stage8d 全量 |
| 12 | commit | 待执行 | HEAD=7f0b3d3,本阶段提交未生成 |

## 范围拆分(本分支交付)

Stage 8-E 交付:
- PaymentRecoveryService:recoverOrder / recoverStaleOrders;provider 查询强制超时(PAYMENT_PROVIDER_TIMEOUT_MS);不可用不等于失败(§28);每次尝试落 payment_recovery_attempts。
- 退款状态机:REFUND_REQUESTED → REFUND_PENDING → REFUNDED / REFUND_FAILED / MANUAL_REVIEW;部分退款(每订单多行,订单行锁 + 事务内 SUM 强制 sum <= captured);recoverRefund 崩溃恢复。
- 会员生命周期:用户级 pg_advisory_xact_lock 串行化延期;惰性过期(不依赖 cron);UNIQUE(source_order_id) 防重放。
- 对账 18 项(R1-R18):dry-run 默认;分类 AUTO_RECOVERABLE / MANUAL_REVIEW_REQUIRED / INFORMATIONAL;--repair 只对 AUTO 项调 POST /api/admin/payments/recovery。
- 人工审核队列:manual_reviews 表 + 队列/详情/action API + 详情 UI;管理员动作白名单全部走 domain service。
- 可观测/安全:DB 限流(payment_rate_limits)+ DB 指标(payment_metrics)+ 审计(payment_operation_audit)+ correlation_id 贯穿 + 日志脱敏 + webhook 加固(大小/content-type/软观测)。

## 明确不在 Stage 8-E(防 scope creep 进 8-F)

- 真实 Alipay 商户凭证与真实网关调用 —— BLOCKED_BY_EXTERNAL_CREDENTIAL;provider 接口位(createCheckout/queryPayment/createRefund/queryRefund)保留,当前抛 PaymentProviderUnavailable。
- Redis 分布式限流 —— DB-backed 替代;Redis 替换路径文档化;BLOCKED_BY_ENVIRONMENT。
- 生产调度器(定时 reconcile)—— 未部署;脚本按需执行,可安全重复。
- 退款商业政策内容(退款窗口/已消费折算/会员使用折算/部分退款折算/拒付)—— POLICY_CONTENT_REQUIRED。
- 告警投递(paging/email)—— 规则/配置 PASS,发送未实现;BLOCKED_BY_ENVIRONMENT。
- 任何新 Method / 任何真钱支付执行。

## 边界注记

8-E 只做增量扩展 + 新表(003 历史迁移不可变);核心不变量下沉数据库(UNIQUE/CHECK);经济真相仍在 credit_ledger(8-C 冻结,append-only trigger forbid_ledger_mutation)。Calculator/Knowledge/Skill 零修改;对账/恢复一律走正式 domain service,绝不直接 UPDATE balance/ends_at 或 INSERT grant(E11/E12)。