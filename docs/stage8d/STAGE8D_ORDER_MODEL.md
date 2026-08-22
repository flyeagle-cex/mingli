# Order Model(§22-§25)

- payment_orders:id/user_id/sku+product_version/display_name/amount_minor/currency/benefit_snapshot/provider/status/
  provider_checkout_id/provider_payment_id/idempotency_key/request_id/paid_at/fulfilled_at/cancelled_at/refunded_at;
- UNIQUE(user_id, idempotency_key)(checkout 双击保护)+ UNIQUE(provider, provider_payment_id)(支付 ID 防重,§31);
- 无 paid 布尔;Order/Payment/Fulfillment 概念分离(§25):payment_events 承载支付证据,fulfillment 由 Ledger/会员行承载;
- 状态机(§24):CREATED → PENDING_PAYMENT → PAID → FULFILLING → FULFILLED;终态 CANCELLED/EXPIRED/FAILED/REFUND_PENDING/REFUNDED。
