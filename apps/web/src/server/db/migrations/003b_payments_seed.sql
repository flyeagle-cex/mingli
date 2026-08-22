-- Stage 8-D 目录种子(§93 生产安全:无假支付;价格为可配置占位,非法律/定价政策)
INSERT INTO purchasable_products (id, product_type, version, display_name, description, amount_minor, currency, credits, membership_days, membership_plan_id)
VALUES
  ('CREDIT_SMALL',  'CREDIT_PACK',           1, '100 Credits',       '平台内部使用额度 100(测试定价,上线前由产品确认)', 1000, 'CNY', 100, 0, NULL),
  ('CREDIT_MEDIUM', 'CREDIT_PACK',           1, '300 Credits',       '平台内部使用额度 300(测试定价,上线前由产品确认)', 2500, 'CNY', 300, 0, NULL),
  ('MEMBER_30D',    'MEMBERSHIP_FIXED_TERM', 1, '会员 30 天',        '会员计划 30 天(不会自动续费)',                    1500, 'CNY', 0,   30, 'MEMBER'),
  ('MEMBER_90D',    'MEMBERSHIP_FIXED_TERM', 1, '会员 90 天',        '会员计划 90 天(不会自动续费)',                    3800, 'CNY', 0,   90, 'MEMBER')
ON CONFLICT (id, version) DO NOTHING;
