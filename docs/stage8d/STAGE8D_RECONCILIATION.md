# Payment Reconciliation(§64-§68)

- scripts/reconcile-payments.mjs(dry-run 默认;绝不默认改真钱状态,§67);
- 检查:PAID 未履约 / FULFILLED 缺 GRANT / GRANT 无订单 / 支付 ID 重复 / 事件重复 / 过期未支付 / 会员无来源订单 / 退款缺补偿 / 退款后仍活跃会员;
- 实测:0 问题;
- Provider 状态差异(webhook 丢失场景):PROVIDER_INTEGRATION.md 提供 alipay.trade.query 对账流程(需商户凭证,§66)。
