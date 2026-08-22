# Refund Lifecycle(Stage 8-E)

状态机复用 8-D refunds 表枚举(ADR-033):REFUND_REQUESTED(请求)→ REFUND_PENDING(处理中)/ REFUNDED(成功)/ REFUND_FAILED(失败)/ MANUAL_REVIEW(人工)。经济补偿与 provider 退款分离,补偿 append-only。

## 请求(admin-only)

- POST /api/admin/payments/refund {orderId, reason 必填, amountMinor 可选(部分退款),Idempotency-Key 可选};
- 记录:actor(admin id)/ reason / amount / correlation / timestamp → refunds 行 + payment_operation_audit(refund_requested);
- 幂等(§12.2):默认 key 'refund:' 拼接 orderId;同 key 重放返回既有退款(即使订单已进入退款状态);并发同 key → UNIQUE 部分索引拒绝 → 409,恰 1 行。

## 部分退款(§13)

- 每订单允许多行;总额 <= 实收由「订单行锁 + 事务内 SUM」强制(超限抛 REFUND_EXCEEDS_CAPTURED → 409);
- credit/membership 的部分退款经济折算 = 政策未定 → PARTIAL_REFUND_POLICY → MANUAL_REVIEW(工程不做折算决定,§13)。

## 经济补偿(§12.4/§12.5)

- credit 全额退款且余额 >= 本单 GRANT → REFUND ledger 条目(负 amount,balance_after 递减,idempotency_key 'refund:' 拼接 orderId),补偿恰一次;旧 GRANT 不改不删;
- 余额不足(已消费)→ CREDIT_INSUFFICIENT → MANUAL_REVIEW,绝不负余额(E6);
- 会员退款:8-D 基线撤销活跃会员 + MEMBERSHIP_REFUND_POLICY 人工审核行(政策 POLICY_CONTENT_REQUIRED);
- provider 退款(真实调用)在事务外执行(§27:超时 PAYMENT_PROVIDER_TIMEOUT_MS);凭证缺失/超时/网关故障 → 保持 REFUND_PENDING,绝不盲目重发。

## 恢复(§12.3)

recoverRefund(refundId)(POST /api/admin/payments/refund/recover):
- REFUNDED → NOOP;MANUAL_REVIEW/REFUND_FAILED → NOOP_TERMINAL;
- REFUND_REQUESTED/REFUND_PENDING → 查询 provider 退款状态:
  - SUCCEEDED → 补偿恰一次(仅 economic_reversal_status='NOT_STARTED' 时,key 'refund:' 拼接 refundId)→ REFUNDED + 订单 REFUNDED + audit;
  - FAILED → REFUND_FAILED;
  - UNKNOWN/PROCESSING → 保留(可再试)。
- 实测:12(请求→补偿→恢复→REFUNDED,补偿恰 1);12b(注入补偿丢失 → 恢复补偿恰 1);T5(20 并发恰 1 行 1 效果)。

## 已知风险(如实)

补偿先行的折中(ADR-033):provider 最终 FAILED 时用户已获经济补偿 → REFUND_FAILED 行 + audit + 人工核对入口;真实凭证环境下应优先 provider 确认后补偿,本环境无凭证无法实现该顺序而保持 8-D 基线,报告如实标注。
