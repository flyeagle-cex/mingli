-- Stage 8-C 种子(§92/§93):只种计划定义与定价/成本表结构,不种任何用户/额度。
-- 生产安全:无 test 账户、无 999999 credits、无假 MEMBER。

INSERT INTO plans (id, name, version, reading_daily_quota, chat_daily_quota, reading_price_credits, chat_price_credits, allow_credit_usage)
VALUES
  ('FREE',   '免费版', 1, 3, 5, 5, 2, false),
  ('MEMBER', '会员测试计划', 1, 10, 30, 5, 2, true)
ON CONFLICT (id) DO NOTHING;

-- 定价 v1(用户价格,内部单位 credits;版本化)
INSERT INTO pricing_versions (version, product, credits, note) VALUES
  (1, 'READING_STANDARD', 5, 'v1:standard AI reading = 5 credits'),
  (1, 'CHAT_FOLLOWUP',    2, 'v1:chat follow-up = 2 credits')
ON CONFLICT (version, product) DO NOTHING;

-- 模型成本 v1:价格来源 CONFIG_REQUIRED(§31:绝不猜 DeepSeek 价格;由部署方配置)
INSERT INTO model_cost_versions (version, provider, model, input_microunits_per_token, output_microunits_per_token, currency, cost_source) VALUES
  (1, 'deepseek', 'deepseek-chat', NULL, NULL, 'USD', 'CONFIG_REQUIRED')
ON CONFLICT (version, provider, model) DO NOTHING;

-- 历史用户回填 FREE(§91:默认 FREE,不自动 MEMBER;role 与 plan 分离)
INSERT INTO user_plans (user_id, plan_id, granted_by, reason)
SELECT id, 'FREE', 'migration', 'Stage 8-C 迁移:历史用户默认 FREE'
FROM users
ON CONFLICT (user_id) DO NOTHING;
