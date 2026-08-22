# Webhook Security(§34-§43)

- 支付宝异步通知:application/x-www-form-urlencoded 原始 body;RSA2(SHA256WithRSA)验签;
- 验签串:参数按 key 字典序 k=v 连接,排除 sign/sign_type,值为解码后原值(官方规范,STAGE8D_PROVIDER_DECISION.md 引用);
- 支付成功判定:trade_status ∈ {TRADE_SUCCESS, TRADE_FINISHED} 且 app_id 与商户配置一致(§84);
- 校验矩阵(§38):签名 → 订单存在 → provider 归属 → 金额(整数分)→ 币种 → 支付 ID 冲突 → 状态;任一失败 NO FULFILLMENT;
- 事件保存:body_hash(不保存完整 payload,§40/§41)+ signature_status + processing_status;
- 验签失败返回 'success'(阻止无限重试)但事件 FAILED_PERMANENT 审计;处理中 DB 失败 → 'fail'(支付宝重试)+ FAILED_RETRYABLE(§88)。
