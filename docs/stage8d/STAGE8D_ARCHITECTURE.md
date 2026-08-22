# Stage 8-D Architecture — Real Payments & Membership Purchase

## 核心不变量(§2/§3)

  Payment 不创造经济真相:可信支付事件只触发 8-C Ledger/Entitlement 受控变化;
  Browser Redirect = UX;Provider Verified Event = Payment Evidence;
  Provider Adapter 绝不直接触碰 Ledger(§28)。

## 链路

  POST /api/payments/checkout(服务端定价+幂等)→ payment_orders(CREATED)
    → [真实收银台:BLOCKED_BY_EXTERNAL_CREDENTIAL 直实标注]
  POST /api/payments/webhook/alipay(原始 body)→ RSA2 验签 → payment_events(幂等入账)
    → 校验矩阵(订单/金额/币种/商户/支付 ID)→ markPaid → 原子履约(Ledger GRANT / 会员激活)→ FULFILLED
  POST /api/admin/payments/refund(admin-only)→ Provider 退款(阻塞如实)+ 经济补偿(REFUND 补偿条目)
  reconcile-payments.mjs(dry-run 默认)对账

## 分层

- apps/web/src/server/payments/:provider(接口)/ alipay-provider(RSA2 验签+网关接口位)/ catalog / orders / payment-events / fulfillment / memberships / refunds;
- 复用 8-C:credit_ledger(GRANT/REFUND,trigger 不可变)/ credit_accounts / user_plans / usage 计划推导(getPlanOfUser 会员感知);
- UI:/pricing、/account/billing、/admin 支付概览;

## 幂等三层(§42-§44)

1. UNIQUE(provider, provider_event_id):事件最多处理一次;
2. UNIQUE(provider, provider_payment_id):同一支付最多关联一个订单;
3. Ledger GRANT idempotency_key='payment:'+orderId(UNIQUE):经济履约恰好一次(实测 100 串行+100 并发重放 = 1 GRANT)。
