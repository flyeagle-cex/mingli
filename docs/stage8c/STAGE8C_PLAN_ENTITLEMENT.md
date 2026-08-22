# Plan & Entitlement(Stage 8-C.2/8-C.3,ADR-024)

## 模型

- plans 表 = PlanDefinition(FREE / MEMBER / 测试用 TINY);reading_daily_quota / chat_daily_quota / reading_price_credits / chat_price_credits / allow_credit_usage;
- user_plans = 当前计划(注册时 assignDefaultPlan → FREE;role ≠ plan,ADMIN 不自动无限,§9/§91);
- EntitlementService = usage-service.getPlanDefinition/getPlanOfUser(集中,不散落 route,§10);
- 匿名:identity = anon:<anonId>,plan 恒 FREE,无钱包(§54)。

## 免费额度(§13/§14)

- 周期:UTC 自然日(utcDayStart;ADR-024 记录,不依赖服务器本地时区);
- 计数:usage_records 中 quota_used=1 且 status NOT IN (RELEASED,FAILED) 且当日;失败释放不吞额度(§45 实测);
- 消费顺序:先免费额度 → 后 credits(集中 UsagePolicy,§26);一次调用一个 unit(§27)。

## 测试环境缩放

- NODE_ENV=test 且 plan ∈ {FREE,MEMBER}:额度 ×100(回归链密集请求;与限流 test 缩放同理);
- 自定义计划(如 TINY)不缩放 —— verify-stage8c 的额度边界测试使用真实数字。
