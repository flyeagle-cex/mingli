# ADR-029:Primary Payment Provider = Alipay

状态:Accepted · 2026-08-22 · Stage 8-D

## 决策

首个真实支付 Provider 实现为 Alipay(支付宝):服务端订单 + 异步通知验签为支付证据;
PaymentProvider 接口保持可扩展(Stripe/WeChat 未来仅需 adapter)。

## 理由

- 目标市场(中文命理文化用户)最匹配;
- 验签规范(RSA2)公开稳定,可用本地密钥对做真实验签单测;
- 无卡数据(收银台由支付宝托管,§111);

## 后果

- 真实调用受商户凭证阻塞(BLOCKED_BY_EXTERNAL_CREDENTIAL);
- 中国大陆以外市场需要新 adapter(接口已预留);
