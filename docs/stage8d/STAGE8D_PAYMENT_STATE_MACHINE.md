# Payment State Machine(§24/§25)

  Order:  CREATED → PENDING_PAYMENT → PAID → FULFILLING → FULFILLED
                                          └→ CANCELLED / EXPIRED / FAILED
                          FULFILLED / PAID → REFUND_PENDING → REFUNDED
  Payment(事件):RECEIVED → VERIFIED → PROCESSING → PROCESSED / FAILED_RETRYABLE / FAILED_PERMANENT
  Fulfillment:由 Ledger GRANT(CREDIT_PACK)与 memberships 行(MEMBERSHIP)承载,order.fulfilled_at 标记

- 全部跳转带 expected-status WHERE 守卫;非法跳转 = FAILED_PERMANENT 事件(审计可查);
- 重放/乱序/并发:三层幂等 + 状态守卫实测(§45/§69/§104/§105)。
