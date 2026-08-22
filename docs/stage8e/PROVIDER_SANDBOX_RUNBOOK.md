# Provider Sandbox Runbook(支付宝沙箱接入手册)

前置:当前无支付宝商户凭证 → 真实网关调用 BLOCKED_BY_EXTERNAL_CREDENTIAL;provider 接口位(createCheckout/queryPayment/createRefund/queryRefund)在 alipay-provider.ts 中经 this.creds() 抛 PaymentProviderUnavailable。本手册描述凭证到位后的接入与验收路径。

## 配置(凭证到位后)

1. 设置 PAYMENT_MODE=sandbox(显式;不按 key 猜模式)。
2. 设置 ALIPAY_APP_ID(商户应用 app_id)。
3. 私钥/公钥:ALIPAY_PRIVATE_KEY(应用私钥 PEM)与 ALIPAY_PUBLIC_KEY(支付宝公钥 PEM);多行 PEM 经 shell env 不可靠 → 生产用 ALIPAY_PRIVATE_KEY_FILE / ALIPAY_PUBLIC_KEY_FILE 文件路径(alipayCredentialsFromEnv 读文件)。
4. 生成应用密钥对:支付宝开放平台生成应用 RSA2 密钥对,上传应用公钥,保留应用私钥;验证公钥用于验签。

## 端到端流程(凭证到位后逐步执行)

1. 真实 checkout:POST /api/payments/checkout(sku)→ createOrder → alipayProvider.createCheckout 返回收银台 URL(checkoutUrl + providerCheckoutId)。
2. 沙箱支付:用户在支付宝沙箱完成支付。
3. 异步 notify:支付宝 POST /api/payments/webhook/alipay(form-urlencoded 原始 body)。
4. RSA2 验签:verifyNotification(buildAlipaySignString + verifyRsa2Sha256)→ 通过。
5. parseNotification → 金额(元字符串 → 整数分,不经过浮点)+ trade_status + out_trade_no。
6. normalizeEvent:TRADE_SUCCESS/TRADE_FINISHED → PAYMENT_SUCCEEDED → 校验矩阵 → markPaid → fulfillOrder(PAID→FULFILLING→经济效果→FULFILLED)。
7. provider 查询:alipayProvider.queryPayment(alipay.trade.query)→ recovery/reconcile 用。
8. 退款:POST /api/admin/payments/refund → alipayProvider.createRefund(alipay.trade.refund)。
9. 退款确认:alipayProvider.queryRefund(alipay.trade.fastpay.refund.query)→ recoverRefund 崩溃恢复。
10. 补偿:退款成功 → credit_ledger append REFUND 条目 + 订单 REFUNDED。
11. 对账:node scripts/reconcile-payments.mjs(dry-run → 复查 → --repair)。

## 需实现/解封的 provider 接口方法(alipay-provider.ts)

| 方法 | 现状态 | 需实现 |
|---|---|---|
| createCheckout | throw PaymentProviderUnavailable | 签名 + 调用 openapi.alipay.com/gateway.do(alipay.trade.precreate/page.pay)→ checkoutUrl |
| queryPayment | throw PaymentProviderUnavailable | alipay.trade.query → status/providerPaymentId/amountMinor |
| createRefund | throw PaymentProviderUnavailable | alipay.trade.refund → providerRefundId/status |
| queryRefund | throw PaymentProviderUnavailable | alipay.trade.fastpay.refund.query → RefundQueryResult |

verifyNotification / parseNotification / normalizeEvent / yuanStringToMinor / buildAlipaySignString / verifyRsa2Sha256 已实现且为 UNIT 级真实 RSA2(验签逻辑不依赖商户私钥,只依赖支付宝公钥)。

## SANDBOX_VERIFIED 前置条件

绝不在真实运行前标注 SANDBOX_VERIFIED。必须满足:
1. 上述 1-11 全部以真实沙箱凭证真实执行(createCheckout→沙箱支付→notify→验签→PAID→履约→query→refund→queryRefund→补偿→reconcile 干净);
2. verify-stage8e 中 Provider Sandbox E2E 由 BLOCKED_BY_EXTERNAL_CREDENTIAL 转为 PASS;
3. 验签/金额/币种/支付 ID 冲突/重复/并发/退款恢复全部以真实网关 notify 复测。

## 测试注入口(如实)

PAYMENT_TEST_HARNESS=1 仅用于 sandbox 单元测试缝合(admin recovery/refund-recover 端点允许注入 providerResult);live 环境绝不设置(否则 403)。真实接入后,生产/沙箱 provider 查询一律走真实 adapter,不读注入。