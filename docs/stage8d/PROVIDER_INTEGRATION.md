# Provider Integration(用户本机验证步骤,§155)

Harness 环境无商户凭证 → 真实支付宝调用 BLOCKED_BY_EXTERNAL_CREDENTIAL。
用户本机(有支付宝开放平台商户账号 + 沙箱应用)步骤:

1. 开通支付宝开放平台沙箱应用;下载应用私钥 + 支付宝公钥;
2. 配置 .env:
   PAYMENT_ENABLED=true
   PAYMENT_MODE=sandbox
   ALIPAY_APP_ID=<沙箱 appId>
   ALIPAY_PRIVATE_KEY_FILE=<应用私钥 PEM 路径>
   ALIPAY_PUBLIC_KEY_FILE=<支付宝公钥 PEM 路径>
3. 构建:npm run build --workspace @fate-platform/web;启动 next start(生产 fail-fast 会校验支付配置,§114);
4. 沙箱验证:
   - POST /api/payments/checkout {sku} → 获得收银台地址(createCheckout 真实调用);
   - 沙箱扫码支付 → 支付宝异步通知 → 观察 payment_events(VERIFIED/PROCESSED)与订单 FULFILLED + credit_ledger GRANT;
   - alipay.trade.query 对账(reconcile-payments 扩展);alipay.trade.refund 退款链路;
5. Live:PAYMENT_MODE=live + 正式商户凭证;沙箱 PASS 绝不冒充 Live(§142/§176)。
