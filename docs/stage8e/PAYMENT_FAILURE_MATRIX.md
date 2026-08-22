# Payment Failure Matrix(Stage 8-E)

每行:故障场景 → 预期状态 / 经济效果 / 重试行为 / 人工审核行为。实测列注明 verify-stage8e 中的证据号。

| # | 场景 | 预期状态 | 经济效果 | 重试行为 | 人工审核 | 实测 |
|---|------|----------|----------|----------|----------|------|
| 1 | checkout 超时/provider 不可用 | 订单 CREATED 保留;响应 BLOCKED_BY_EXTERNAL_CREDENTIAL | 无 | 用户/系统可重试 checkout(幂等 Idempotency-Key) | 否 | 8-D 基线 |
| 2 | provider 不可用(recovery 查询) | 订单状态保留(CREATED/PENDING_PAYMENT) | 无 | attempt 记录 PROVIDER_UNAVAILABLE;stale 扫描/对账 R11 再触发 | 否 | 28 |
| 3 | webhook 丢失(local PENDING,provider SUCCESS) | recovery → PAID → FULFILLED | 恰 1 GRANT/会员 | 恢复幂等 | 否 | 03 |
| 4 | webhook 伪造 | 事件 INVALID_SIGNATURE,0 履约 | 无 | 不重试(FAILED_PERMANENT),指标 invalid_signature | 否 | 27 / 8-D |
| 5 | webhook 篡改(合法签名被改内容) | 验签失败同上 | 无 | 同上 | 否 | 8-D 基线 |
| 6 | webhook 重复(100 串行) | 1 事件 + 1 履约 | 恰 1 | DUPLICATE_EVENT 短路 | 否 | 21(T1) |
| 7 | webhook 100 并发重放 | 1 事件 + 1 履约 | 恰 1 | 同上 | 否 | 22(T2) |
| 8 | DB 失败于事件插入前 | webhook 响应 fail → provider 重试 | 无 | provider 自动重发 | 否 | 8-D 基线(FAILED_RETRYABLE) |
| 9 | DB 失败于事件插入后 | 事件 PROCESSING/RETRYABLE;重放走事件幂等 | 无(未履约) | 重放安全 | 否 | 8-D 基线 |
| 10 | crash after PAID before fulfillment | 订单 PAID(或 FULFILLING);恢复续履约 | 恢复后恰 1 | recovery:PAID/FULFILLING → 直接履约 | 否 | 02/04 |
| 11 | crash during fulfillment(GRANT 已提交,状态未更新) | 恢复发现既有 GRANT → 校验一致 → 跳过授信 → FULFILLED | 恰 1 | 幂等 | 不一致 → ECONOMIC_CONFLICT | 12b 同构 |
| 12 | crash after economic effect before order state | 同上(单事务:要么全提交要么全回滚;注入场景由既有 GRANT 检查兜底) | 恰 1 | 幂等 | 否 | 11 同构 |
| 13 | refund 超时 | refunds REFUND_PENDING 保留;绝不盲目重发 | 请求时已补偿(8-D 基线) | recoverRefund:先查询 provider 再决定 | 否 | 12 |
| 14 | refund provider 成功 + 本地 crash | recoverRefund → provider SUCCEEDED → 补状态 + 补偿恰一次 → REFUNDED | 恰 1 REFUND 条目 | 幂等(状态守卫 + refundId 幂等键) | 否 | 12/12b |
| 15 | refund 重复(同请求重放 / 并发) | 1 退款行 + 1 经济效果;并发冲突 409 | 恰 1 | idempotency_key 重放返回既有;并发 UNIQUE 拒绝 | 否 | 13/T5 |
| 16 | 会员并发购买(两笔不同订单) | 两行会员,链式延期(advisory lock 串行化) | 两次合法权益 | 不需要 | 否 | T7 |
| 17 | 会员同订单 replay(100 重放 / 20 并发恢复) | 1 行会员 | 恰 1 | UNIQUE(source_order_id) | 否 | 09/T6 |
| 18 | recovery 并发(20 workers 同订单) | 1 履约 + 19 no-op | 恰 1 | 行锁 + 三层幂等 | 否 | 06 |
| 19 | reconciliation 重复运行 | dry-run 只读;结果稳定;repair 幂等 | 无直接经济效果 | 重复安全 | 发现项进队列 | 17/18 |
| 20 | provider/local 金额不符 | 订单 MANUAL_REVIEW;0 履约 | 无 | 不自动履约 | AMOUNT_MISMATCH | 19 |
| 21 | currency 不符 | 订单 MANUAL_REVIEW;0 履约 | 无 | 不自动履约 | CURRENCY_MISMATCH | 20 |
| 22 | provider payment identity 冲突 | 订单 MANUAL_REVIEW;绝不选一个 | 无 | 不自动履约 | PAYMENT_ID_CONFLICT | 8-D 基线(webhook)+ recovery 分支 |
| 23 | 退款余额不足(已消费) | refunds MANUAL_REVIEW + 审核行;余额 >= 0 | 无(补偿不执行) | recoverRefund → NOOP_TERMINAL | CREDIT_INSUFFICIENT | 14 |
| 24 | provider 查询返回 PENDING/UNKNOWN | 订单保留;attempt PROVIDER_PENDING | 无 | stale 扫描再试 | 否 | 逻辑分支 |
| 25 | 事件滞留(RECEIVED/PROCESSING > 30min) | 对账 R17 信息级提示 | 无 | webhook 重试/人工 | 否 | 17 同族 |
| 26 | 会员退款政策缺失 | 8-D 基线撤销 + 审核行;政策等待输入 | 撤销按 8-D 基线 | 不自动 | MEMBERSHIP_REFUND_POLICY | POLICY_CONTENT_REQUIRED |
| 27 | 部分退款折算政策缺失 | PARTIAL_REFUND_POLICY → MANUAL_REVIEW | 无 | 不自动 | PARTIAL_REFUND_POLICY | §13 语义 |
