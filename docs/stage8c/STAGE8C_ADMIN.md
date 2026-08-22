# Admin Commercial(Stage 8-C.13,§60-§64)

## 能力

- POST /api/admin/commercial/grant {userId, amount, reason} → ledger GRANT + actor 审计(§50-§52);
- GET /api/admin/commercial/overview → totals(users/usage/grants/refunds)+ today(reading/chat/refunds/failed/aiCalls/tokens/costMicrounits);
- GET /api/admin/commercial/user?id= → plan/balance/usage/ledger(§61);
- /admin 页面扩展「商业概览」section(§60)。

## 原则

- 不显示 Revenue/Profit/GMV(本阶段无真实支付,§64);
- 模型成本显示 CONFIG_REQUIRED 状态,不显示虚假数字;
- Admin 不能 DELETE ledger(trigger 强制);错误只能补偿调整(§52)。
