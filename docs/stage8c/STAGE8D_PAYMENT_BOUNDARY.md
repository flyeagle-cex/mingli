# Stage 8-D Payment Boundary(§65-§67)—— 仅架构契约,不实现 Provider

## 未来真实支付必须遵循

1. 支付确认只来自 Payment Provider 的 **verified webhook**(签名校验/幂等),绝不信任客户端回调/查询参数;
2. 流程:Provider → Webhook(验证)→ Order 状态 → PaymentConfirmed → Ledger GRANT(带 providerOrderId 引用);
3. 禁止:/api/payment/success?paid=true 之类路径直接加 Credits(§66);
4. GRANT 必须携带:actor=provider、reference_type=payment、reference_id=orderId、idempotency_key=webhookEventId;
5. 退款到银行卡仅由 provider 流程发起,系统内以 REFUND 补偿条目记账;
6. OrderService/PaymentProvider 为未来接口位;本阶段仅 test/admin audited grant。
