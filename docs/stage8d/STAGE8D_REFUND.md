# Refund(§54-§62)

- Admin-only(§56);理由必填(审计,§131);普通用户 403(实测);
- 状态:REFUND_REQUESTED → REFUND_PENDING → REFUNDED / REFUND_FAILED / MANUAL_REVIEW;每订单一条(UNIQUE);
- Provider 退款与经济补偿分离(§54):Provider 调用缺失凭证 → BLOCKED_BY_EXTERNAL_CREDENTIAL 如实;经济补偿走 8-C REFUND 补偿条目(旧 GRANT 不修改,§62);
- Credit 场景:余额 >= 本笔 GRANT → 自动 reversal;否则 MANUAL_REVIEW(实测 50<300 场景,无负余额,§58);
- 会员场景:撤销会员;复杂情况 MANUAL_REVIEW(§59);
- 法律/退款政策内容:系统能力就绪,POLICY_CONTENT_REQUIRED(不编造,§60/§127)。
