# Stage 8-C Commercialization Audit

Date:2026-08-22 · Branch:stage8c-commercialization-economy · Base:stage8b-real-production-services(be0b35b)

## 现有商业相关能力盘点(真实代码审计)

| 能力 | 状态 | 位置/说明 |
|---|---|---|
| plan | MISSING | 无 plans 表;users 仅有 role(user/admin) |
| role | EXISTS | users.role CHECK(user/admin);服务端校验(auth.requireAdmin) |
| quota | MISSING | 无限流外的使用额度 |
| usage counter | MISSING | 无使用计数 |
| wallet | MISSING | 无 credit 概念 |
| credits | MISSING | — |
| ledger | MISSING | — |
| billing | MISSING | —(Stage 8-D 支付边界预留) |
| token usage | PARTIAL | provider.ts 已捕获 rawUsage(prompt/completion/total tokens);但未透出到 route/存储 |
| model cost | MISSING | 无成本表 |
| usage idempotency | PARTIAL | readings/shares 有 UNIQUE 约束;无 usage 概念;x-request-id 贯穿 |
| request id | EXISTS | middleware x-request-id + PlatformObserver.requestId |
| transaction support | EXISTS | SqlDriver.transaction + PostgresSqlDriver(实测回滚) |
| admin metrics | PARTIAL | /admin 页面 + /api/admin/overview(用户/反馈/错误;无商业指标) |
| rate limit | EXISTS | 8-B 共享 RateLimitStore(15 接入点;生产 Redis 适配器,沙箱 BLOCKED) |
| anonymous identity | EXISTS | fp_anon httpOnly cookie(anonId) |
| DeepSeek credential | EXISTS | server-side env / ~/.dsh fallback(provider 层) |
| PostgreSQL 真实集成 | EXISTS | 8-B:14.23 + SqlDriver + 迁移/备份/恢复 |

## 8-C 需要新建(不重复已有能力)

- plans / user_plans(PlanDefinition + 服务端 entitlement 中心);
- credit_accounts(投影)+ credit_ledger(经济真相,不可变);
- usage_records(使用状态机 + 幂等 UNIQUE + 定价版本);
- pricing_versions / model_cost_versions(定价与内部成本分离,CONFIG_REQUIRED);
- EntitlementService/UsagePolicy/CreditService/UsageReservationService(集中,不散落 route);
- 计量接入:interpret(READING_STANDARD)与 chat(CHAT_FOLLOWUP);create/history/favorite/share 零成本;
- 复用:auth/anon cookie、x-request-id、SqlDriver 事务、RateLimitStore(经济层在其上叠加,不重写)、/admin 扩展。

## 关键设计决定(见各 ADR)

- role ≠ plan(ADMIN 不自动无限;ADR-024);
- ledger = 经济真相;余额是投影,可 reconcile(ADR-025);
- usage RESERVED→CONFIRMED/RELEASED;失败=补偿条目退款(ADR-026);
- 免费额度按 UTC 自然日,先 quota 后 credits,一次调用一个 unit(ADR-024/026);
- 用户定价 = 产品定价(versioned);模型 token 成本 = 内部成本核算(不直接决定用户扣费)(ADR-027/028);
