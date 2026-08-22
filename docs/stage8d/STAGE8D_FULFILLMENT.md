# Fulfillment(§44-§47)

- 原子履约单事务:锁订单(FOR UPDATE)→ 校验 PAID → 8-C Ledger GRANT(reference_type='payment_order', reference_id=orderId, idempotency_key='payment:'+orderId)或会员激活 → 标记 FULFILLED;
- 恰好一次:GRANT 由 credit_ledger UNIQUE(user_id, idempotency_key) 硬保证(实测 100+100 重放 = 1 GRANT);
- Provider Adapter 不触碰 Ledger(§28);不建 payment_ledger 第二本账(§92);
- 失败重试:事件 FAILED_RETRYABLE 可重放;重放因三层幂等安全(§139)。
