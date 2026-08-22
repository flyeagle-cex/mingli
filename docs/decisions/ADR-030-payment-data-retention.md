# ADR-030:Payment Data Retention(支付审计 vs 隐私删除)
状态:Accepted · 2026-08-22 · Stage 8-D

- payment_orders / payment_events / memberships / refunds 不建 users FK 级联:用户删除流程 = anonymize(保留经济交易,剥离身份),不得级联删账(§126);
- 事件不保存完整 Provider payload,只保存 canonical 字段 + body_hash(§40/§41);
- 不保存卡数据/PAN/CVV/完整个人支付细节(§40/§128);
- 本决策不构成任何法域合规声明(§126)。