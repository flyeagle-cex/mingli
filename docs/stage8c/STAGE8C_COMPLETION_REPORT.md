# Stage 8-C — Completion Report

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE8D**
(Redis 真实服务验证继承 8-B BLOCKED_BY_ENVIRONMENT;外部支付未实现属本阶段预期;两者均无经济正确性漏洞,§131)

## Git State

- branch:stage8c-commercialization-economy(自 stage8b-real-production-services be0b35b 创建)
- commit:abdd0b6
- tag:stage8c-commercialization-economy(annotated)
- base:stage8b-real-production-services @ be0b35b
- main:7f817c3(untouched)
- working tree:clean(提交后)

## Commercial Architecture

- Plans:FREE(3 解读/5 追问每日)/ MEMBER(测试计划 10/30,允许 Credits)/ TINY(verify 用真实数字测试计划);role ≠ plan;
- Entitlements:集中 usage-service(getPlanDefinition/getPlanOfUser/assignDefaultPlan);route 不写死计划判断;
- Quota:UTC 自然日;先免费额度后 Credits;失败释放不吞额度;匿名=FREE 限免无钱包;
- Credits:整数单位;credit_accounts(投影,CHECK≥0)+ credit_ledger(真相,trigger 禁 UPDATE/DELETE);
- Ledger:GRANT/USAGE/REFUND/ADJUSTMENT/EXPIRATION/SEED;balance_after;actor 审计;UNIQUE(user_id,idempotency_key);
- Usage:RESERVED→CONFIRMED/RELEASED/FAILED;UNIQUE(user_id,idempotency_key);FOR UPDATE;quota/credits 同事务;
- Pricing:pricing_versions(READING_STANDARD=5 / CHAT_FOLLOWUP=2 credits,versioned);usage 记录 pricing_version;
- Model Cost:model_cost_versions(CONFIG_REQUIRED);真实 DeepSeek token 透传;microunits 整数;
- Idempotency:Idempotency-Key header;重放返回既有结果不重跑模型;
- Reconciliation:scripts/reconcile-usage.mjs(dry-run 默认;stale RESERVED 回收;余额=ledger 校验)。

## Implemented(8-C.1 ~ 8-C.17)

8-C.1:STAGE8C_AUDIT.md(能力盘点)。8-C.2/8-C.3:plans/user_plans/UTC 额度。8-C.4/8-C.5:credit_accounts+credit_ledger+trigger。
8-C.6:usage 保留协议。8-C.7:interpret/chat 计量(create/history/favorite/share 零成本)。8-C.8:token 透传+成本表。
8-C.9:失败补偿退款(实测)。8-C.10:幂等+并发(实测)。8-C.11:滥用保护(负余额 CHECK/匿名限免/限流保留)。
8-C.12:/account/usage 页+API。8-C.13:admin 商业总览/用户查询/审计授信 + /admin 扩展。8-C.14:STAGE8D_PAYMENT_BOUNDARY(仅契约)。
8-C.15:安全(IDOR/权限/客户端不可信 实测)。8-C.16:002 迁移+seed(生产安全)+历史用户 FREE 回填。8-C.17:verify-stage8c 22/22。

## Database

- 新表:plans / user_plans / credit_accounts / credit_ledger / usage_records / pricing_versions / model_cost_versions;
- 约束:PK ×7、UNIQUE(email/token_hash/favorite/user_id+idempotency_key ×2)、CHECK(role/feedback/余额≥0/amount≠0/quota∈{0,1}/cost_status/entry_type/product/status)、FK ×3(user_plans/credit_accounts)、不可变 trigger;
- 索引:idx_user_plans_plan / idx_ledger_user_created / idx_ledger_type / idx_usage_user_created / idx_usage_status;
- 迁移:002_commercial.sql + 002b_commercial_seed.sql(幂等;pg-schema-bootstrap 应用全部 migrations,splitter 尊重 dollar-quoting)。

## Concurrency / Idempotency / Failure Injection(真实 PG + 真实 HTTP)

- 并发 20 × (余额 10 / 价 2):恰好 5 CONFIRMED、15 INSUFFICIENT_CREDITS(402)、余额 0、无负余额(实测);
- 幂等:同 key 两次 → 1 usage + 1 debit + 第二次 usageReplay=true(实测);
- 失败注入:无-key 故障服务器 interpret → 500 → usage RELEASED + REFUND 补偿条目 + 余额复原(实测);
- 前置失败零扣费;失败释放不吞免费额度(实测);
- reconcile dry-run:余额=ledger 投影 0 差异、无负余额、无重复幂等、usage↔ledger 引用一致(实测)。

## User UI / Admin Dashboard

- /account/usage:计划/今日额度/Credits 余额/最近使用/明细;「平台内部使用额度,暂不支持真钱充值」提示;
- /admin 扩展商业概览:今日确认解读/追问、授信/返还、Token 量;CONFIG_REQUIRED 成本提示,无虚假 Revenue。

## Security

- IDOR:A 账本不含 B 数据;普通用户/匿名访问 admin 商业接口 403/4xx;客户端不可选价格/余额/计划/退款(服务端计算);
- Admin 授信:理由必填 + actor 审计 + ledger 条目;admin 不能 DELETE ledger(trigger);
- 秘密扫描:0 命中。

## PostgreSQL Verification / Backup-Restore

- 全部经济行为直连 SQL 核查(usage_records/credit_ledger/credit_accounts 行级断言);
- pg_dump 814,426B(14 表含 8-C)→ pg_restore 往返 55433 → 7+7 表行数一致 + 经济 hash(ledger 18/sum 118,usage 18)两库一致(§94/§95)。

## Redis Inherited Gate

status:BLOCKED_BY_ENVIRONMENT(8-B 继承;沙箱无 redis-server)。reason:沙箱网络仅 npm registry。
local verification command:docker compose -f docker-compose.stage8b.yml up -d redis → node scripts/verify-stage8b-redis.mjs

## Regression

- Bazi/Liuren/Meihua/Astrology/Tarot:46 脚本全量链 FAILED_COUNT 0(计量接入后零 Truth 回归);
- Auth/History/Favorite/Share/Feedback/Admin:verify-stage7 29/29;
- Stage8B infrastructure:verify-stage8b PASS 13 / BLOCKED 1;Stage8C:verify-stage8c PASS 22 / FAIL 0;

## Tests

- lint:0 错误 0 警告;typecheck:0;build(web + workspace --if-present):成功;postgres integration:真实;stage8c verify:PASS;
- e2e:真实 HTTP(真实 DeepSeek interpret 一次,记录 input_tokens=2856/output_tokens=1445);
- diff-check:干净;secret scan:0 命中;vitest:BLOCKED_BY_ENVIRONMENT(沙箱 tinypool EPERM,继承)。

## External Tests Not Run

- 真实 Redis 服务(继承 8-B);真实支付(Stage 8-D,预期);真实货币收入(预期无)。

## Warnings

1. Redis 真实服务验证继承 8-B BLOCKED;
2. 模型成本 CONFIG_REQUIRED(未配官方价,不猜);
3. test 环境 FREE/MEMBER 额度 ×100(仅测试;TINY 计划真实数字);
4. 沙箱测试实例 PG checkpoint 配置(仅测试,8-B 继承);
5. 计量边界对 interpretation-core 的 additive 透传(§107:文件清单见 STAGE8C_ARCHITECTURE.md)。

## Known Issues

无经济正确性漏洞(§130 清单逐项实测)。

## Files Changed

- apps/web/src/server/economy/*(8 文件)+ db/migrations/002*.sql + account/usage/* + api/admin/commercial/* + 10 计量 route 文件 + auth/register(默认计划)+ admin/page;
- packages/interpretation-core:provider/method-registry/lifecycle/index + 5×{interpretation,chat,method-runtime}(计量边界 additive);
- scripts:verify-stage8c / reconcile-usage / pg-schema-bootstrap(全迁移+8-C 约束负向);
- docs/stage8c/*(10)+ ADR-024~028 + PROJECT_STATE + CHANGELOG。

## ADRs

ADR-024 Plan/Entitlement · ADR-025 Credit Ledger · ADR-026 Usage 保留协议 · ADR-027 定价版本化 · ADR-028 模型成本核算。

## Next Recommended Stage

Stage 8-D — Real Payments & Membership Purchase(接 Stage8D_PAYMENT_BOUNDARY 契约;verified webhook → Order → PaymentConfirmed → Ledger GRANT)。

## Stage 8-C Stop

> Stage 8-C ends here. Do not start Stage 8-D without a new explicit instruction.
