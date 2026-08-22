# Stage 8-D — Completion Report

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE8E**
(真实 Provider 调用 BLOCKED_BY_EXTERNAL_CREDENTIAL;Redis 继承 8-B BLOCKED;SKU 定价为可配置占位;法律退款政策 POLICY_CONTENT_REQUIRED —— 均无支付/经济正确性漏洞,§174)

## Git State

- branch:stage8d-real-payments(自 stage8c-commercialization-economy 8338904 创建)
- commit:b08b7a6
- tag:stage8d-real-payments(annotated)
- base:stage8c-commercialization-economy @ 8338904
- main:7f817c3(untouched)
- working tree:clean(提交后)

## Stage 8-C Baseline

- verify-stage8c:PASS 22 / FAIL 0(重跑确认);full regression:46 脚本 FAILED_COUNT 0;
- economic integrity:reconcile 余额=ledger 0 差异、无负余额、无重复幂等。

## Payment Provider

- provider:Alipay(支付宝)Primary(ADR-029);Stripe/WeChat Pay = interface 预留;
- why selected:目标市场(中文命理用户)匹配;RSA2 验签规范公开稳定;收银台托管无卡数据;
- mode:sandbox(显式 PAYMENT_MODE;不按 key 猜,§116);
- official docs:opendocs.alipay.com 异步通知验签(RSA2/SHA256WithRSA;验签串=k 升序 k=v 排除 sign/sign_type);
- credentials:BLOCKED_BY_EXTERNAL_CREDENTIAL(无商户账户;不编造、不注册,§13);
- sandbox:NOT_RUN;live:NOT_RUN(§140/§176 如实)。

## Commercial Architecture

- Catalog:purchasable_products(SKU+version;CREDIT_SMALL/MEDIUM + MEMBER_30D/90D;整数分;快照);
- Orders:payment_orders(状态机;UNIQUE(idempotency, providerPaymentId);无 paid 布尔);
- Payments:payment_events(RSA2 验签;body_hash;signature/processing 状态;UNIQUE(provider, providerEventId));
- Payment Events:RECEIVED→VERIFIED→PROCESSING→PROCESSED/FAILED_RETRYABLE/FAILED_PERMANENT;
- Fulfillment:单事务;Ledger GRANT(idempotency='payment:'+orderId)/会员激活;
- Credits:复用 8-C credit_ledger/credit_accounts(不建第二本账,§92);
- Membership:memberships(固定期;UNIQUE source_order_id;延期 max(now, ends_at)+N;惰性过期);
- Refund:refunds(admin-only;经济补偿 REFUND 条目;余额不足 MANUAL_REVIEW);
- Reconciliation:reconcile-payments.mjs(dry-run;9 项检查)。

## Implemented(8-D.1 ~ 8-D.25)

8-D.1:STAGE8D_AUDIT.md。8-D.2:STAGE8D_PROVIDER_DECISION.md+ADR-029。8-D.3-8-D.5:catalog+003 迁移+PaymentProvider 接口+AlipayAdapter。
8-D.6-8-D.8:checkout API+webhook route(原始 body 验签→事件→矩阵→履约)。8-D.9-8-D.11:事件/订单状态机+原子履约。
8-D.12-8-D.14:信用包→Ledger GRANT;会员→激活;三层幂等(100 串行+100 并发=1 GRANT)。8-D.15:admin 退款(补偿/MANUAL_REVIEW)。
8-D.16:reconcile-payments。8-D.17-8-D.19:/pricing+/account/billing+admin 支付面板+退款/查询 API。8-D.20:安全测试矩阵。
8-D.21:结构化事件审计。8-D.22:备份/恢复 19 表+支付/经济 hash 一致。8-D.23:伪造/不符/重放/并发/余额不足注入。
8-D.24:PAYMENT_ENABLED/MODE 显式;凭证缺失如实。8-D.25:verify-stage8d 20/20。

## Database

- new tables:purchasable_products / payment_orders / payment_events / memberships / refunds;
- migrations:003_payments.sql + 003b_payments_seed.sql(幂等;生产安全);
- constraints:CHECK(金额≥0/状态枚举/会员 ends_at>started_at)+ UNIQUE(id+version, user+idemkey, provider+paymentId, provider+eventId, orderId 退款/会员)+ FK 无级联(审计保留,ADR-030);
- indexes:orders(user,status)/events(order)/memberships(user,ends)/refunds(order,status);
- immutability:credit_ledger trigger 继续(支付不触碰旧账)。

## Order State Machine

states:CREATED/PENDING_PAYMENT/PAID/FULFILLING/FULFILLED/CANCELLED/EXPIRED/FAILED/REFUND_PENDING/REFUNDED;
transitions:守卫 WHERE 状态;非法跳转 FAILED_PERMANENT 事件;
idempotency:checkout key / providerPaymentId / 履约 key 三层。

## Webhook Security(实测)

signature:RSA2-SHA256(本地密钥对真实验签,UNIT 级);raw body 原文;merchant app_id 校验;
amount/currency 校验矩阵;event idempotency;payment idempotency;伪造签名→0 履约+审计事件。

## Fulfillment / Membership / Refund(实测)

- Credit:合法通知→FULFILLED+恰 1 GRANT+余额投影;100+100 重放=1;
- Membership:激活/计划推导/30d+30d 延期/过期回落 FREE;
- Refund:admin 403 保护;补偿条目-100;余额 50<300→MANUAL_REVIEW 无负余额;
- 假 success 页:404+0 履约。

## Concurrency Tests

100 串行同事件 + 100 并发同事件:1 事件 + 1 GRANT(PostgreSQL 同步真相,实测)。

## Payment Verification Level

Unit:PASS(真实 RSA2 验签/解析/金额转换)。Sandbox:NOT_RUN。Live:NOT_RUN。(§140/§176)

## PostgreSQL / Backup-Restore

real integration:全部行为直连 SQL 核查(orders/events/ledger/accounts/memberships/refunds 行级);
backup:pg_dump 891,342B(19 表);restore 往返 55433 行数一致;支付/经济 hash 两库一致(orders 17/events 47/memberships 10/refunds 6/ledger 53/1336)。

## Redis Inherited Warning

status:BLOCKED_BY_ENVIRONMENT(8-B 继承)。reason:沙箱无 redis-server。local verify command:docker compose -f docker-compose.stage8b.yml up -d redis → node scripts/verify-stage8b-redis.mjs

## Regression

Bazi/Liuren/Meihua/Astrology/Tarot:46 脚本 FAILED_COUNT 0;Fact Contract/Guard/Evidence:通过(8-B/8-C 链);
Auth/History/Favorite/Share/Feedback/Admin:verify-stage7 29/29;Quota/Credits/Ledger/Usage/Cost:verify-stage8c 22/22;
Stage8B infrastructure:verify-stage8b PASS 13/BLOCKED 1;Stage8D:verify-stage8d PASS 20/FAIL 0。

## Tests

lint:0 错误 0 警告;typecheck:0;build:成功;postgres:真实;stage8c:22/22;stage8d:20/20;
provider:UNIT PASS / Sandbox NOT_RUN / Live NOT_RUN;e2e:真实 HTTP(验签/履约/会员/退款全链路);
diff-check:干净;secret scan:0 命中(含 ALIPAY 密钥/PEM 模式);vitest:BLOCKED(继承沙箱 EPERM)。

## External Tests Not Run

- 真实支付宝网关(createCheckout/query/refund/真实 notify):BLOCKED_BY_EXTERNAL_CREDENTIAL;
- Provider Sandbox/Live:NOT_RUN;真实 Redis:继承 BLOCKED;真实真钱支付:未执行(§141 授权缺失)。

## Warnings

1. 真实 Provider 调用 BLOCKED_BY_EXTERNAL_CREDENTIAL(用户本机步骤:PROVIDER_INTEGRATION.md);
2. SKU 定价为可配置占位(上线前由产品确认);
3. 法律退款政策 POLICY_CONTENT_REQUIRED(系统能力就绪,不编造);
4. Redis 继承 8-B BLOCKED;
5. 自动续费订阅 OUT OF SCOPE(默认不实现,§6)。

## Known Issues

无支付/经济正确性漏洞(§173 清单逐项实测)。

## Files Changed

- apps/web/src/server/payments/*(8 文件)+ db/migrations/003*.sql + api/payments/* + api/account/{orders,billing} + api/admin/payments/* + app/{pricing,account/billing} + admin/page + economy/usage-service(会员计划推导)+ .env.example;
- scripts:verify-stage8d / reconcile-payments;tools:密钥生成/清理(不入库);
- docs/stage8d/*(13)+ ADR-029/030 + PROJECT_STATE + CHANGELOG。

## ADRs

ADR-029 Primary Payment Provider(Alipay)。ADR-030 Payment Data Retention(审计 vs 隐私删除)。

## Next Recommended Stage

Stage 8-E — Commercial Operations & Growth 或 Method Expansion(需用户明确指令,不自动开始)。

## Stage 8-D Stop

> Stage 8-D ends here. Do not start Stage 8-E without a new explicit instruction.
