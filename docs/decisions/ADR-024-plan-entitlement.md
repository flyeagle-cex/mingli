# ADR-024:Plan / Entitlement 架构
状态:Accepted · 2026-08-22 · Stage 8-C

- 计划=产品权限(plans 表);role=系统权限(users.role);两者分离,ADMIN 不自动无限(§9);
- 权益集中:EntitlementService(usage-service),route 不写死计划判断(§10);
- 免费额度:UTC 自然日边界(§14);失败释放不吞额度;
- 历史用户默认 FREE;注册时 assignDefaultPlan(§91);
- 匿名=FREE 限免、无钱包(§54)。