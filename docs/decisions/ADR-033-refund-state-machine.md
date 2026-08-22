# ADR-033 — Refund State Machine & Economic Compensation

- 状态:已接受(Accepted)
- 日期:Stage 8-E
- 范围:payments/refunds.ts(refunds 表 + manual_reviews + audit)

## Context

8-D 退款是「单发、补偿先行」的简化实现:admin-only、REFUND 补偿条目、余额不足 MANUAL_REVIEW、UNIQUE(order_id) 单发。生产需要:可恢复生命周期、幂等重试、部分退款、provider 成功 + 本地 crash 恢复。

## Decision

1. **状态机复用 8-D 枚举**(§12:REQUESTED≈REFUND_REQUESTED / PROCESSING≈REFUND_PENDING / SUCCEEDED≈REFUNDED / FAILED≈REFUND_FAILED / MANUAL_REVIEW),不新建第二套退款真相表;迁移 004 只加列与索引。
2. **幂等(§12.2)**:idempotency_key 默认 'refund:' 加 orderId(保持 8-D 单发语义),UNIQUE 部分索引 + 服务层重放返回既有结果;provider_refund_id 唯一映射。T5 实测 20 并发同请求 → 1 成功 + 19 拒绝(409),经济效果恰 1。
3. **部分退款(§13)**:允许每订单多行(迁移 004 移除 UNIQUE(order_id));总额 <= 实收由事务内订单行锁 + SUM 强制;重放不突破上限。credit/membership 的部分退款经济折算 → PARTIAL_REFUND_POLICY → MANUAL_REVIEW(工程不做折算政策,§13/POLICY_CONTENT_REQUIRED)。
4. **经济补偿 append-only(E4/E5)**:REFUND ledger 条目,旧 GRANT 不改不删;补偿恰一次:请求时(8-D 基线行为,余额充足即补偿)+ 恢复路径(economic_reversal_status='NOT_STARTED' 才补偿,idempotency_key 'refund:' 加 refundId)。绝不负余额(E6):不足 → CREDIT_INSUFFICIENT → MANUAL_REVIEW。
5. **crash 恢复(§12.3)**:recoverRefund → provider 查询退款状态:SUCCEEDED → 补偿一次 → REFUNDED;FAILED → REFUND_FAILED;UNKNOWN/PROCESSING → 保留。
6. **会员退款政策(§12.6)**:8-D 基线(撤销活跃会员)保留,同时开 MEMBERSHIP_REFUND_POLICY 人工审核行;退款窗口/已消费折算/拒付等政策输入 = POLICY_CONTENT_REQUIRED,工程只提供 policy result input + safe state transition。

## Alternatives

- provider 成功后补偿(provider-first)→ 未采纳:本环境无凭证,provider 恒 UNAVAILABLE,若 provider-first 则 verify-stage8d 基线(请求即补偿)回退;采用「补偿在请求时恰一次 + 恢复不重复补偿」折中,并在 REFUND_LIFECYCLE.md 记录风险与恢复路径。
- 新建 refund_requests 表替代 refunds → 拒绝:引入第二套退款真相,与 8-D 对账/回归断裂;复用枚举即可表达全部生命周期。
- DELETE GRANT 退款 → 拒绝:破坏 append-only 经济历史(E4)。

## Tradeoffs

- 补偿先行:provider 最终 FAILED 时用户已获经济补偿,需人工核对(REFUND_FAILED + audit 行 + 人工审核入口);8-E 无凭证环境无此路径,文档明确标注。

## Failure Behavior

- provider 退款超时/不可用 → 保持 REFUND_PENDING(可恢复),绝不盲目重发退款(§27:query-before-retry,recoverRefund 先查询)。
- 补偿丢失(crash 注入实测)→ 恢复时以 refundId 幂等键补偿一次。

## Economic Invariants

E4(不删历史 GRANT)、E5(append REFUND)、E6(余额 >= 0)由本 ADR 保证。
