# Stage 8-D Provider Decision(§10-§15)

## Selected Provider:Alipay(支付宝)作为 Primary

- 目标市场:中文用户(全站中文、DeepSeek、命理文化产品)—— 支付宝是大陆市场最普遍的支付方式之一;
- 支付模式:服务端创建订单 → 客户端唤起收银台(扫码/App/H5)→ **异步通知(notify)为唯一支付证据**;
- 架构:PaymentProvider 接口 + AlipayAdapter(仅一个真实实现;Stripe/WeChat Pay 为 future interface 位,§12);
- 凭证状态:**BLOCKED_BY_EXTERNAL_CREDENTIAL**(无商户账户/AppID/应用私钥/支付宝公钥;不编造、不注册云账户,§13)。

## Official Documentation(以官方为准,§11)

- 异步通知验签:opendocs.alipay.com「异步通知验签」(RSA2(SHA256WithRSA),sign 为 base64;
  验签字符串 = 参数按 key 字典序排序后 k=v&k=v(排除 sign、sign_type;值不做 URL 编码));
- 支付成功判定:notify 中 trade_status ∈ {TRADE_SUCCESS, TRADE_FINISHED} 且 app_id 与商户一致;
- 幂等:out_trade_no(商户订单号)+ trade_no(支付宝交易号)双重判重;
- 查询/退款:alipay.trade.query / alipay.trade.refund(官方网关 openapi.alipay.com)。

## 本阶段凭证缺失下的诚实边界(§14/§142)

- Provider API 真实调用(创建订单/查询/退款/真实 notify):BLOCKED_BY_EXTERNAL_CREDENTIAL;
- RSA2 验签算法用本地生成的测试密钥对做 **UNIT 级** 真实验证(真实 RSA2-SHA256 验签逻辑,非 mock 通过);
- Sandbox/Live 均 NOT_RUN;Completion Report 单独如实标注(§140/§176)。

## Alternatives Considered

- WeChat Pay v3(平台证书链、加解密复杂度更高)→ deferred;
- Stripe(hosted checkout、webhook HMAC 清晰;但不支持大陆商户 onboarding,与目标市场不符)→ deferred;
- 均只需实现 PaymentProvider interface 即可接入(订单/履约/退款架构与 Provider 无关)。
