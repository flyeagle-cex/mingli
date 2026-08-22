# Stage 8-D Payment Readiness Audit

Date:2026-08-22 · Branch:stage8d-real-payments · Base:stage8c-commercialization-economy(8338904)

| 能力 | 状态 | 说明 |
|---|---|---|
| Product catalog | MISSING | 8-C 只有 usage 定价(pricing_versions);无可购买 SKU |
| Orders | MISSING | 无订单概念 |
| Payment attempts | MISSING | — |
| Payment events | MISSING | — |
| Payment provider | MISSING | 8-C 明确 STAGE8D_PAYMENT_BOUNDARY 契约,无实现 |
| Webhook endpoint | MISSING | — |
| Membership model | PARTIAL | plans/user_plans 存在;无期限/来源订单 |
| Credit grant integration | EXISTS | 8-C grantCredits(ledger GRANT,可复用) |
| Refund model | PARTIAL | 8-C REFUND 补偿条目(usage 释放);无支付退款状态机 |
| Reconciliation | PARTIAL | reconcile-usage(经济层);无支付层对账 |
| Payment audit | PARTIAL | ledger actor 审计;无订单审计 |
| User billing UI | MISSING | 无 /pricing、/account/billing |
| Admin billing UI | MISSING | /admin 无支付面板 |
| Payment secrets | MISSING | 无;.env.example 无支付变量 |
| Provider credentials | BLOCKED | 无商户账户/AppID/密钥;不得编造(§13) |
| Return URL | MISSING | APP_URL 已有(可复用) |
| Webhook URL | MISSING | — |
| Production domain / HTTPS | PARTIAL | APP_URL 存在;真实域名/证书待部署 |

## 8-D 需新建

purchasable_products(SKU+版本)/ payment_orders(状态机)/ payment_events(事件+幂等)/ memberships(期限+来源订单)/ refunds(退款状态机);
PaymentProvider 接口 + AlipayAdapter(RSA2 验签);checkout API(服务端定价+幂等);webhook route(原始 body 验签→事件→原子履约);
会员:固定期、延期策略、过期推导(role≠plan 保持);admin-only 退款(Provider 退款+经济补偿,复杂→MANUAL_REVIEW);
reconcile-payments;UI:/pricing、/account/billing、admin 支付面板;.env.example 支付变量;备份/恢复含支付表。

## 复用(不重复实现)

8-C credit_ledger(GRANT/REFUND,trigger 不可变)、credit_accounts、user_plans、usage_records、经济对账脚本、限流、auth/admin 鉴权、SqlDriver 事务。
