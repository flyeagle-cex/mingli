# Stage 8-E 基线审计(基于真实代码)

> 审计范围:Stage 8-D 真实支付代码。本文所有断言来自实际读取的文件;不依据任何完成报告。
> 相对路径基准:apps/web(Next.js App Router)、scripts、tools。
> 文档风格:中文叙述 + 英文技术标识符;只陈述事实,不含营销。

## 1. Git 基线

- 分支 stage8e-payment-operations 自 stage8d-real-payments @ 7f0b3d3 创建(本审计不运行 git,仅陈述基线)。
- 后续所有 8-E 工作应以此提交为起点。

## 2. Order schema & 状态机

文件: apps/web/src/server/db/migrations/003_payments.sql、apps/web/src/server/payments/orders.ts。

payment_orders 建表(003_payments.sql L23-48):

- 主键 id TEXT PRIMARY KEY(运行时 "po-"+randomUUID())。
- user_id TEXT NOT NULL(无 FK 级联,删除=anonymize,§126)。
- sku TEXT NOT NULL、product_version INT NOT NULL、display_name TEXT NOT NULL。
- amount_minor INT NOT NULL CHECK (amount_minor >= 0)、currency TEXT NOT NULL。
- benefit_snapshot JSONB NOT NULL(结构 {credits, membershipDays, planId},SKU 快照)。
- provider TEXT NOT NULL DEFAULT "alipay"。
- status TEXT NOT NULL CHECK (status IN (...)) —— 允许状态(10 个):
  CREATED, PENDING_PAYMENT, PAID, FULFILLING, FULFILLED, CANCELLED, EXPIRED, FAILED, REFUND_PENDING, REFUNDED。
- provider_checkout_id TEXT、provider_payment_id TEXT、idempotency_key TEXT NOT NULL、request_id TEXT NOT NULL。
- 时间列: paid_at、fulfilled_at、cancelled_at、refunded_at、created_at、updated_at(后两者 NOT NULL DEFAULT now())。
- 约束/索引:
  - UNIQUE (user_id, idempotency_key)(订单幂等,§30/§31)。
  - UNIQUE (provider, provider_payment_id)(支付 ID 幂等,§43)。
  - idx_orders_user_created (user_id, created_at DESC)、idx_orders_status (status)。

状态机(orders.ts): CREATED→PENDING_PAYMENT→PAID→FULFILLING→FULFILLED;终态 CANCELLED/EXPIRED/FAILED/REFUND_PENDING/REFUNDED;无 paid 布尔(§23)。

关键迁移函数(orders.ts,均为条件 UPDATE + RETURNING):
- markPaid(orderId, providerPaymentId): status="PAID" ... WHERE id=$1 AND status IN ("CREATED","PENDING_PAYMENT")(L72-78)。
- markFulfilling: WHERE status="PAID"; markFulfilled: WHERE status="FULFILLING"(L80-94)。
- markRefunded: WHERE status IN ("PAID","FULFILLED","REFUND_PENDING")(L96-102)。
- markRefundPending: WHERE status IN ("PAID","FULFILLED")(L104-110)。
- markFailed(orderId, _reason): WHERE status IN ("CREATED","PENDING_PAYMENT")(_reason 被 void 丢弃,L112-118)。

## 3. PaymentEvent schema

文件: apps/web/src/server/db/migrations/003_payments.sql L51-68、apps/web/src/server/payments/payment-events.ts。

payment_events 建表:
- id TEXT PRIMARY KEY(运行时 "pe-"+randomUUID())。
- provider TEXT NOT NULL、provider_event_id TEXT NOT NULL。
- event_type TEXT NOT NULL(TRADE_SUCCESS/TRADE_FINISHED/PARSE_ERROR/UNKNOWN 等)。
- body_hash TEXT NOT NULL —— 只存 SHA-256 十六进制摘要,不存原始 payload。
- signature_status TEXT NOT NULL CHECK (IN ("VALID","INVALID","NOT_VERIFIED"))。
- processing_status TEXT NOT NULL CHECK (IN ("RECEIVED","VERIFIED","PROCESSING","PROCESSED","FAILED_RETRYABLE","FAILED_PERMANENT"))。
- order_id TEXT、provider_payment_id TEXT、amount_minor INT、currency TEXT。
- error_code TEXT NOT NULL DEFAULT ""(setProcessingStatus 截断 200 字符)。
- received_at、processed_at。
- UNIQUE (provider, provider_event_id)(§42);索引 idx_events_order (order_id)。

原始 payload 处理: webhook 传入的 rawBody 仅用于 (a) 验签、(b) 计算 body_hash = sha256(rawBody)(payment-events.ts L53、alipay-provider.ts parseNotification L116)。原始 body 不落库、不落日志;无 redaction 层(因为根本不存原文)。NOT_VERIFIED 枚举值已定义但当前代码路径只写入 VALID/INVALID。

## 4. Purchasable products catalog

文件: apps/web/src/server/db/migrations/003_payments.sql L5-20、003b_payments_seed.sql、apps/web/src/server/payments/catalog.ts。

purchasable_products 列: id TEXT PK(SKU)、product_type TEXT CHECK (IN ("CREDIT_PACK","MEMBERSHIP_FIXED_TERM"))、version INT DEFAULT 1、display_name、description、amount_minor INT CHECK (>=0)、currency DEFAULT "CNY"、credits INT DEFAULT 0、membership_days INT DEFAULT 0、membership_plan_id TEXT、active BOOLEAN DEFAULT true、created_at; UNIQUE (id, version)。

种子(003b_payments_seed.sql,ON CONFLICT (id, version) DO NOTHING):

| SKU | type | amount_minor | credits | membership_days | plan |
|---|---|---|---|---|---|
| CREDIT_SMALL | CREDIT_PACK | 1000(¥10) | 100 | 0 | NULL |
| CREDIT_MEDIUM | CREDIT_PACK | 2500(¥25) | 300 | 0 | NULL |
| MEMBER_30D | MEMBERSHIP_FIXED_TERM | 1500(¥15) | 0 | 30 | MEMBER |
| MEMBER_90D | MEMBERSHIP_FIXED_TERM | 3800(¥38) | 0 | 90 | MEMBER |

服务端定价执行路径: checkout route 只读取 b.sku,调用 getProduct(sku)(catalog.ts L19-23,SELECT * FROM purchasable_products WHERE id=$1 AND active ORDER BY version DESC LIMIT 1),订单金额/权益完全取自 DB 行,客户端提交的 price/credits 字段被忽略(verify-stage8d L80-81 有回归断言)。价格快照机制: 创建订单时把 product.amountMinor/credits/membershipDays/planId 复制进 payment_orders.amount_minor 与 benefit_snapshot,后续履约/退款读订单快照而非重新查目录(orders.ts L46-49、fulfillment.ts L24)。

## 5. Payment provider interface

文件: apps/web/src/server/payments/provider.ts。

接口 PaymentProvider(L33-45):
- readonly name: string;
- verifyNotification(rawBody: string): boolean(验签,唯一支付证据);
- parseNotification(rawBody: string): VerifiedPaymentEvent(验签通过后归一化);
- createCheckout(order: { outTradeNo; subject; amountMinor; currency }): Promise<CheckoutResult>;
- queryPayment(outTradeNo: string): Promise<{ status; providerPaymentId: string|null; amountMinor }>;
- createRefund(outTradeNo, amountMinor, reason): Promise<{ providerRefundId; status }>。

VerifiedPaymentEvent 字段: provider, providerEventId, eventType, outTradeNo, providerPaymentId, amountMinor, currency, appId, sellerId, rawBodyHash。

PaymentProviderUnavailable extends Error(L6-11): 构造参数 reason: "BLOCKED_BY_EXTERNAL_CREDENTIAL" | "PAYMENT_DISABLED"。实际只有 BLOCKED_BY_EXTERNAL_CREDENTIAL 被抛出(alipay-provider.ts);"PAYMENT_DISABLED" 是定义但从未抛出的枚举值(结账关闭在 checkout route 用响应状态 PAYMENT_DISABLED 表达,不抛异常)。

## 6. Alipay adapter

文件: apps/web/src/server/payments/alipay-provider.ts。

- 验签串 buildAlipaySignString(L33-39): 参数按 key 字典序 k=v 连接,排除 sign/sign_type 及空值(值不解 URL 编码)。
- verifyNotification(rawBody)(L82-94): 读 ALIPAY_PUBLIC_KEY 或 ALIPAY_PUBLIC_KEY_FILE;缺公钥返回 false;sign_type !== "RSA2" 返回 false;否则 verifyRsa2Sha256(...)。
- verifyRsa2Sha256(L55-61): createVerify("RSA-SHA256").update(signString,"utf8").verify(publicKeyPem, Buffer.from(sig,"base64")),异常返回 false。
- parseNotification(L96-118): 仅接受 trade_status ∈ {TRADE_SUCCESS, TRADE_FINISHED},否则 throw;校验 app_id 与 ALIPAY_APP_ID 匹配(§84);providerEventId = params.notify_id(缺失时 "notify-"+sha256(rawBody).slice(0,24));rawBodyHash = sha256(rawBody)。
- 元→分 yuanStringToMinor(L64-71): 字符串拆分整数/小数,不经过浮点(§20/§122)。
- createCheckout / queryPayment / createRefund(L120-137): 先 this.creds()(缺 ALIPAY_APP_ID/ALIPAY_PRIVATE_KEY/ALIPAY_PUBLIC_KEY 即抛 BLOCKED_BY_EXTERNAL_CREDENTIAL),随后无条件 throw BLOCKED_BY_EXTERNAL_CREDENTIAL(真实网关调用未实现,保持接口位)。
- alipayCredentialsFromEnv()(L19-30): ALIPAY_PRIVATE_KEY || readFileSync(ALIPAY_PRIVATE_KEY_FILE)、ALIPAY_PUBLIC_KEY || readFileSync(ALIPAY_PUBLIC_KEY_FILE)(PEM *_FILE 支持,§36)。
- paymentConfig()(L143-147): enabled = PAYMENT_ENABLED==="true"||"1";mode = PAYMENT_MODE==="live" ? "live" : "sandbox" —— 模式显式读取,不按 key 猜(§115/§116),但任何非 "live" 值静默回落 sandbox,无枚举校验。

## 7. Order creation / checkout flow

文件: apps/web/src/app/api/payments/checkout/route.ts。

- 客户端只提交 { sku }(price/credits 被忽略)。
- POST /api/payments/checkout: 读 x-request-id(缺则 newRequestId());currentUser() 空 → 401 UNAUTHORIZED;JSON 解析失败 → 400;SKU 不存在 → 404 SKU_NOT_FOUND。
- Idempotency-Key: 读 header idempotency-key,缺则 "auto-"+randomUUID();传入 createOrder → UNIQUE(user_id, idempotency_key) 同 key 返回既有订单。
- 先创建订单再判支付开关: createOrder 恒执行;然后 paymentConfig() —— !enabled 返回 checkout.status="PAYMENT_DISABLED"(L32-34)。
- enabled=true 时(L36-40)并不调用 alipayProvider.createCheckout(),而是硬编码返回 checkout.status="BLOCKED_BY_EXTERNAL_CREDENTIAL"。即真实收银台创建路径当前是死代码,订单永远停留在 CREATED。

## 8. Webhook flow

文件: apps/web/src/app/api/payments/webhook/alipay/route.ts、apps/web/src/server/payments/payment-events.ts。

webhook route(L12-17): raw = await req.text()(无 body 大小上限);processProviderNotification(raw);响应 FAILED_RETRYABLE → "fail",其余 → "success"(验签失败也返回 success 以免无限重试,但绝不履约,事件记为 FAILED_PERMANENT 可审计)。该 route 不读 x-request-id、不查 PAYMENT_ENABLED/PAYMENT_MODE。

processProviderNotification 完整序列(payment-events.ts L52-136):

1. bodyHash = sha256(rawBody);alipayProvider.verifyNotification 失败 → recordEvent(signature_status="INVALID", processing_status="FAILED_PERMANENT", error_code="INVALID_SIGNATURE"),返回 FAILED_PERMANENT。
2. parseNotification 抛错 → recordEvent(PARSE_ERROR)。
3. 事件入账 recordEvent(L23-42): INSERT ... ON CONFLICT (provider, provider_event_id) DO NOTHING RETURNING id;未插入 → 查既有行,返回 inserted:false。已存在 → 直接返回 PROCESSED / fulfilled:true / DUPLICATE_EVENT。
4. 校验矩阵(§38): getOrder(outTradeNo) 不存在 → UNKNOWN_ORDER;order.provider !== event.provider → PROVIDER_MISMATCH;order.amountMinor !== event.amountMinor → AMOUNT_MISMATCH;order.currency !== event.currency → CURRENCY_MISMATCH(均 setProcessingStatus FAILED_PERMANENT)。
5. 支付 ID 第二层幂等: getOrderByProviderPaymentId 存在且非本单 → PAYMENT_ID_CONFLICT(FAILED_PERMANENT)。
6. order.status==="FULFILLED" → ALREADY_FULFILLED(PROCESSED);非 CREATED/PENDING_PAYMENT/PAID → BAD_ORDER_STATE(FAILED_PERMANENT)。
7. markPaid → 失败返回 ORDER_STATE_RACE(FAILED_RETRYABLE);成功则 fulfillOrder。
8. catch 块: DB 暂时失败 → setProcessingStatus(rec.id,"FAILED_RETRYABLE","PROCESSING_ERROR")。

恰好一次的三层幂等:
- 层 1(事件级): UNIQUE(provider, provider_event_id) + ON CONFLICT DO NOTHING(payment-events.ts L32,§42)。
- 层 2(支付 ID 级): UNIQUE(provider, provider_payment_id) + getOrderByProviderPaymentId 冲突检测(orders.ts,§43)。
- 层 3(履约级): 履约 GRANT 的 idempotency_key = "payment:" + orderId,被 credit_ledger UNIQUE(user_id, idempotency_key) 硬保证(fulfillment.ts L35,§44);会员 source_order_id UNIQUE 兜底。

## 9. Fulfillment service

文件: apps/web/src/server/payments/fulfillment.ts。

fulfillOrder(orderId)(L14-48): 单事务 driver.transaction(q => ...):

1. SELECT * FROM payment_orders WHERE id=$1 FOR UPDATE;无行返回 false;status!=="PAID" → 仅 FULFILLED 返回 true(幂等成功),否则 false。
2. benefit.credits > 0: INSERT INTO credit_accounts ... ON CONFLICT DO NOTHING → SELECT balance ... FOR UPDATE → 计算 newBalance = balance + credits → 写 credit_ledger(entry_type="GRANT", amount=credits, balance_after=newBalance, reason="购买 "+sku, reference_type="payment_order", reference_id=orderId, idempotency_key="payment:"+orderId, actor_user_id=NULL)→ UPDATE credit_accounts SET balance=newBalance。
3. benefit.membershipDays > 0 && planId: activateMembershipTx(见 §11)。
4. UPDATE payment_orders SET status="FULFILLED" ... WHERE status="PAID"。

金额来源 = 订单快照 benefit_snapshot.credits(非目录重查)。事务内任何 throw → 驱动层 ROLLBACK(postgres-sql-driver.ts L55-57),order 停在 PAID,可安全重放(三层幂等)。

## 10. Refund implementation

文件: apps/web/src/server/payments/refunds.ts、迁移 003_payments.sql L86-100。

refunds 列与约束:
- id TEXT PRIMARY KEY("rf-"+randomUUID())。
- order_id TEXT NOT NULL UNIQUE(确认: 每订单最多一条退款,v1 单发);冗余索引 idx_refunds_order(order_id)。
- user_id TEXT NOT NULL、admin_user_id TEXT NOT NULL、reason TEXT NOT NULL(截 200)。
- provider_refund_id TEXT(可空)。
- amount_minor INT NOT NULL CHECK (amount_minor >= 0)(当前恒 = 订单全额,无部分退款)。
- status TEXT NOT NULL CHECK (IN ("REFUND_REQUESTED","REFUND_PENDING","REFUNDED","REFUND_FAILED","MANUAL_REVIEW"))。
- economic_reversal_status TEXT NOT NULL DEFAULT "NOT_STARTED" CHECK (IN ("NOT_STARTED","PROCESSING","SUCCEEDED","REVERSED","FAILED","NOT_APPLICABLE"))。
- created_at、updated_at;索引 idx_refunds_status(status)。

requestRefund({orderId, adminUserId, reason})(L20-92):
- 状态门槛: 仅 PAID / FULFILLED 可退。
- 已存在退款 → 返回既有行(orderStatus/refundStatus 都读退款行 status,非订单 status —— 字段语义瑕疵)。
- Credit 场景: balance >= benefit.credits → 写 credit_ledger entry_type="REFUND", amount=-credits, balance_after=newBalance, reference_type="payment_refund", reference_id=orderId, idempotency_key="refund:"+orderId, actor_user_id=adminUserId,更新余额,economicReversal="SUCCEEDED";否则 MANUAL_REVIEW(绝不产生负余额,§57/§58)。
- 会员场景: 调 getActiveMembership + revokeMembership。
- economicReversal==="MANUAL_REVIEW" → 退款 status=MANUAL_REVIEW 且 economic_reversal_status="NOT_STARTED"(待人工,补偿未执行);否则 status=REFUND_REQUESTED、econStatus=SUCCEEDED/NOT_APPLICABLE。
- Provider 退款(非 MANUAL_REVIEW): alipayProvider.createRefund(...) 恒抛 BLOCKED → catch 分支 providerRefund="BLOCKED_BY_EXTERNAL_CREDENTIAL",退款置 REFUND_PENDING;真实成功路径(providerRefund="SUCCEEDED",置 REFUNDED + provider_refund_id="provider-"+refundId)当前不可达。
- 事务边界瑕疵: markRefundPending / markRefunded(orders.ts)内部用 getSqlDriver().query(独立连接),在 requestRefund 的 driver.transaction 回调内被调用但不在同一事务,回滚不会回滚订单状态。

admin-only 强制: apps/web/src/app/api/admin/payments/refund/route.ts 用 requireAdmin()(见 §13)。

## 11. Membership implementation

文件: apps/web/src/server/payments/memberships.ts、迁移 L71-83、apps/web/src/server/economy/usage-service.ts。

memberships 列: id PK、user_id、plan_id、source_order_id TEXT NOT NULL UNIQUE(一笔订单最多一条会员,§44)、started_at、ends_at、status CHECK (IN ("ACTIVE","EXPIRED","REVOKED"))、revoked_reason DEFAULT ""、created_at; CHECK (ends_at > started_at);索引 idx_memberships_user_ends(user_id, ends_at DESC)。

- getActiveMembership(L17-27): 惰性过期 —— 先 UPDATE memberships SET status="EXPIRED" WHERE status="ACTIVE" AND ends_at <= now()(只翻状态不改 ends_at),再 SELECT ... WHERE user_id=$1 AND status="ACTIVE" AND ends_at > now() ORDER BY ends_at DESC LIMIT 1。
- activateMembershipTx(fulfillment.ts L51-68,事务内复用): 延期公式 —— 取现有最新 ACTIVE 的 ends_at,若 > now 则 start = latestEnd,否则 start = now;end = start + days*86400000;INSERT ... ON CONFLICT (source_order_id) DO NOTHING。
- role ≠ plan: 会员只影响运行时计划,不改变 users.role(§26/§91)。
- getPlanOfUser(usage-service.ts L61-68,会员优先): 先 getActiveMembership → 返回 membership.planId;否则读 user_plans.plan_id;无行回落 "FREE"。

## 12. Credit ledger linkage

文件: 迁移 002_commercial.sql、apps/web/src/server/economy/{credit-service,credit-service-tx,types,usage-service}.ts。

- credit_ledger: id PK、user_id(无 FK,删除=anonymize)、entry_type CHECK (IN ("GRANT","USAGE","REFUND","ADJUSTMENT","EXPIRATION","SEED"))、amount INT CHECK (amount <> 0)(有符号: GRANT/REFUND 为正、USAGE 为负)、balance_after INT CHECK (balance_after >= 0)、reason、reference_type、reference_id、idempotency_key、actor_user_id、metadata JSONB、created_at; UNIQUE (user_id, idempotency_key);索引 idx_ledger_user_created、idx_ledger_type。
- 不可变触发器: forbid_ledger_mutation() + trg_ledger_immutable BEFORE UPDATE OR DELETE(002_commercial.sql L110-119)—— DB 层禁止 UPDATE/DELETE,错误只能追加补偿条目。
- credit_accounts 投影: user_id PK REFERENCES users ON DELETE CASCADE、balance CHECK (balance >= 0)、reserved CHECK (reserved >= 0)、updated_at。
- usage_records: 状态机 RESERVED/CONFIRMED/RELEASED/FAILED;UNIQUE (user_id, idempotency_key);quota_used CHECK (IN (0,1))。
- 幂等: credit_ledger UNIQUE(user_id, idempotency_key) 为余额变更幂等硬保证;GRANT(grantCredits 默认 key "grant:"+entryId)、履约 GRANT("payment:"+orderId)、退款("refund:"+orderId)、usage 扣费("usage:"+entryId)、usage 返还("refund:"+entryId)。
- CHECK (balance_after >= 0) 与 credit_accounts.balance CHECK (>=0) 双保险防负余额。

## 13. Admin authorization

文件: apps/web/src/server/auth.ts、apps/web/src/app/admin/page.tsx。

- admin 授权辅助函数 = requireAdmin(),导入路径 @/server/auth(文件 apps/web/src/server/auth.ts L98-101): currentUser() 后 return u && u.role==="admin" ? u : null。所有 admin payment 路由(admin/payments/order|overview|refund、admin/commercial/grant|user|overview、admin/overview)都用它。
- 会话 cookie 机制: SESSION_COOKIE="fp_session";token = randomBytes(32).toString("base64url"),只存 token_hash = sha256(AUTH_SECRET + ":" + token)(sessions 表 token_hash UNIQUE);cookie httpOnly + SameSite=Lax + 30 天(生产 secure)。
- 401 vs 403: currentUser() 空 → 业务路由返回 401 UNAUTHORIZED(checkout/orders/billing);requireAdmin() 返回 null → 返回 403 FORBIDDEN。注意: requireAdmin 把「未登录」与「非 admin」合并为 null,admin 路由对未登录用户也返回 403(而非 401)。
- Admin 页面结构: app/admin/page.tsx(Server Component,requireAdmin() 失败 redirect("/login")),内含支付概览 section(订单/会员/退款计数 + BLOCKED_BY_EXTERNAL_CREDENTIAL 标注);API 路由按 app/api/admin/** 模式组织。注册时 admin 角色由 getServerEnv().adminEmails 命中授予(auth.ts L32)。

## 14. Reconciliation implementation

文件: scripts/reconcile-payments.mjs。

- DB 连接: resolvePg()(从 node_modules/pg 或 apps/web/node_modules/pg 或 tools/embedded-pg/node_modules/pg 经 createRequire 加载),然后 new pg.Client({ connectionString: dbUrl, connectionTimeoutMillis: 5000 })。连接串来源: --database-url 参数,否则 TEST_DB_URL(stage8b/lib.mjs: process.env.STAGE8B_DATABASE_URL || "postgres://fate:fate@127.0.0.1:5432/postgres")。
- 9 项检查(issue code):

| # | issue code | 检查 |
|---|---|---|
| 1 | PAID_NOT_FULFILLED | PAID 且 updated_at 超 10 分钟 |
| 2 | FULFILLED_WITHOUT_GRANT | FULFILLED 有 credits 但无 reference_type="payment_order" GRANT |
| 3 | GRANT_WITHOUT_ORDER | ledger payment_order 条目无对应订单 |
| 4 | PAYMENT_ID_DUP | provider_payment_id 分组计数 >1 |
| 5 | (无 code,仅 say) | payment_events provider_event_id 分组 >1 |
| 6 | STALE_PENDING | CREATED/PENDING_PAYMENT 超 --stale-hours(默认 24) |
| 7 | MEMBERSHIP_WITHOUT_ORDER | ACTIVE 会员无来源订单 |
| 8 | REFUND_WITHOUT_REVERSAL | 退款 econ=SUCCEEDED 但无 payment_refund 账本 |
| 9 | REVERSED_BUT_ACTIVE_MEMBERSHIP | FULFILLED 退款且会员仍 ACTIVE |

- 输出: say(level,msg) 打印 [PASS]/[WARN]/[ISSUE]/[SUMMARY]/[FAIL] 前缀行。
- dry-run 默认、无任何 repair(SUMMARY 明示「未修改任何数据」);issues.length>0 → process.exit(1);只打印前 20 条 issue。provider 侧差异需要 PROVIDER_INTEGRATION.md 的 query 流程(未实现)。

## 15. Logging implementation

- 无独立 logger 模块(grep logger 无 src 命中)。
- 结构化 JSON 日志仅存在于基础设施层(直接 console.error(JSON.stringify({...}))):
  - infra-bootstrap.ts L28/31/37/39(storage/redis 选择,console.log)。
  - postgres-sql-driver.ts L35(pool idle 错误,scope:"postgres-pool")。
  - redis-client.ts L27(scope:"redis")、redis-rate-limit-store.ts L35(scope:"redis-rate-limit", event:"fail_closed")。
- Stage 7 事件流: ops.ts 的 logError()(追加 errorStore JSONL)与 trackEvent()(追加 analyticsStore JSONL,ADR-022,文件追加不进 PG)。但支付代码零调用: checkout/webhook/refund/fulfillment/payment-events 均无 logError/console.*。
- x-request-id: middleware.ts 为所有请求注入 x-request-id(响应头 + 透传);checkout/refund/admin 路由 echo 该头;但 webhook route 不读/不回显 x-request-id,且 payment_events 表无 request_id 列 → webhook 事件无法与请求关联。
- IS 记录: webhook 失败/验签失败以 payment_events 行(signature_status/processing_status/error_code)持久化,是唯一审计记录;不记录: checkout/refund 错误无结构化日志、无原始 body(仅 sha256)、无 provider 出站调用日志。

## 16. Metrics implementation

- 不存在任何 metrics/计数器/prometheus 代码: grep metrics|prometheus|prom-client|counter 在 apps/web/src 无命中;唯一「metrics」是 eval 脚本里的基准统计变量(非应用监控)。
- GET /api/admin/payments/overview(route.ts)返回内容: testMode、paymentEnabled、orders(orderCounts() 按 status 计数)、memberships(membershipCounts() active/expired/revoked)、refunds(refundCounts() 按 status 计数)、webhook:{ invalidSignatures, failedPermanent }(来自 payment_events 的 signature_status="INVALID" 与 processing_status="FAILED_PERMANENT" 计数),以及 note。无告警规则、无时序/聚合、无 exporter。

## 17. Environment validation

- 环境读取/校验: apps/web/src/server/env.ts —— getServerEnv()(缓存单例)、validateServerEnv()(非阻塞警告)、assertProductionEnv()(生产 fail-fast)、assertProductionInfrastructure()、resolveInfraMode()、runtimeNodeEnv()。
- ServerEnv 接口不含任何支付变量;支付 env 由支付代码直接读 process.env。
- 支付相关 env 变量(实际被读取):
  - PAYMENT_ENABLED、PAYMENT_MODE(alipay-provider.ts paymentConfig)。
  - ALIPAY_APP_ID、ALIPAY_PRIVATE_KEY、ALIPAY_PUBLIC_KEY、ALIPAY_PRIVATE_KEY_FILE、ALIPAY_PUBLIC_KEY_FILE(alipayCredentialsFromEnv / verifyNotification)。
  - 支付变量未纳入 validateServerEnv / assertProductionEnv,即生产环境缺失支付宝凭证不会 fail-fast(与 DB/REDIS 不同)。
- .env.example(仓库根)含支付段: PAYMENT_ENABLED=false、PAYMENT_MODE=sandbox、ALIPAY_APP_ID=、ALIPAY_PRIVATE_KEY=、ALIPAY_PUBLIC_KEY=(注释 §13/§113-§116)。apps/web/.env.example 不含支付变量。

## 18. Rate limiting

- 机制(Stage 7/8-B 复用):
  - 核心 FixedWindowRateLimiter(进程内 Map,packages/interpretation-core/src/platform/rate-limit.ts,超限抛 RATE_LIMITED/429)。
  - 抽象 RateLimitStore + ProcessLocalRateLimitStore(infra.ts),生产由 RedisRateLimitStore(Lua INCR + PEXPIRE,fail-closed)注入(infra-bootstrap.ts)。
  - 业务入口 consumeRateLimit(key, limit, windowMs)(infra.ts L72-81,test 模式窗口/限额缩放);clientRateLimitKey(ip:route) 用 x-forwarded-for。
- 覆盖端点: login(10/60s)、register(5/60s)、share(10/60s)、feedback(10/60s),以及 readings create(30/60s)/interpret(20/60s)/chat(20/60s)经各方法 _limiter.ts。
- 支付端点(结账/webhook/admin 退款)完全无 rate limiting。

## 19. Migrations

- 迁移文件(顺序,目录 apps/web/src/server/db/migrations/): 001_init.sql、002_commercial.sql、002b_commercial_seed.sql、003_payments.sql、003b_payments_seed.sql(无 000)。
- 下一迁移号 = 004(含 seed 则 004b)。
- 应用机制: scripts/pg-schema-bootstrap.mjs —— 读取该目录全部 .sql、按文件名排序、拼接,用 dollar-quoting 感知的 splitStatements 拆分语句,逐条执行两遍以证明幂等;无 schema_migrations 追踪表(grep schema_migrations|migration_track 无命中),幂等完全依赖 CREATE TABLE IF NOT EXISTS / ON CONFLICT DO NOTHING。脚本还做约束负向测试(含 ledger 不可变 trigger、负余额 CHECK)。

## 20. Verification scripts inventory

- scripts/verify-stage8c.mjs(265 行): 分类 PASS/FAIL/BLOCKED_BY_ENVIRONMENT/SKIP_NOT_APPLICABLE;连主 PG(5432)+ smoke 服务器(3199,NODE_ENV=test)+ 失败注入服务器(3200,无 DEEPSEEK key);--base/--fail-base 可覆盖。会话处理: 注册/登录返回的 Set-Cookie 合并进 per-user jar(fp_session + fp_anon 不互相覆盖);admin 经 SQL 提权(UPDATE users SET role="admin")。收尾跑 reconcile-usage.mjs。
- scripts/verify-stage8d.mjs(243 行): 分类 PASS/FAIL/BLOCKED_BY_EXTERNAL_CREDENTIAL/NOT_RUN(§140/§176 区分 Unit/Sandbox/Live);连 TEST_DB_URL + smoke 服务器(3199,配置 ALIPAY_APP_ID/ALIPAY_PUBLIC_KEY 为本地测试密钥,私钥读 tools/embedded-pg/alipay-test-private.pem);用 node:crypto sign("RSA-SHA256") 构造真实 RSA2 签名 notify;覆盖伪造签名/金额不符/100 次重放/100 并发/会员延期/退款/IDOR/对账。收尾跑 reconcile-payments.mjs。
- 清理: tools/embedded-pg/cleanup-8d-test.mjs(非 scripts/)—— 先 DROP TRIGGER trg_ledger_immutable,删除 email LIKE "8d-%"/"8c-%" 用户的 refunds/memberships/payment_events/payment_orders/usage_records/credit_ledger/credit_accounts/user_plans/users,再重建 trigger;硬编码 pg.Client(host 127.0.0.1:5432, user fate, password fate, database postgres)。
- 备份/恢复: scripts/backup-postgres.mjs 用 tools/pgdump-tools/.../pg_dump.exe -Fc --no-owner --no-privileges 导出,manifest.json 记录 sha256(createHash("sha256") 对 dump 文件)、sizeBytes、tableCounts、不含凭据。scripts/restore-postgres.mjs 恢复前校验 sha256,断言目标库名含 stage8b|test|restore(或专用 55433 postgres 库),非空目标拒绝(除非 --force),恢复后比对 tableCounts。
- 共享库 scripts/stage8b/lib.mjs: resolvePg()、TEST_DB_URL、RESTORE_DB_URL、say(level,msg)、canonicalize()/truthHash()(递归键排序 JSON 后 sha256)。

## 21. Current failure/recovery gaps(vs Stage 8-E 需求)

以下均基于所读代码,为真实缺口:

1. 无恢复服务: 没有 webhook 失败重试 job、没有 provider queryPayment 驱动的订单补全/对账闭环(queryPayment 实现为空,恒抛 BLOCKED)。
2. 退款单发无生命周期: refunds UNIQUE(order_id) 限制每单一条,无 REFUND_REQUESTED→REFUND_PENDING→REFUNDED/REFUND_FAILED 推进 job,无退款 webhook 回调处理,无 provider 退款查询;provider 退款真实成功路径当前不可达(createRefund 恒抛)。
3. 无退款幂等/部分退款: 退款靠 UNIQUE(order_id) 防重,无 provider 级 refund idempotency key;amount_minor 恒为全单,无部分退款。
4. 无人工审核队列: MANUAL_REVIEW 仅是一个 status 值 + economic_reversal_status="NOT_STARTED",无队列 UI/API/流转。
5. 对账仅 9 项且无 repair: dry-run 只读,不修 PAID_NOT_FULFILLED/STALE_PENDING 等;第 5 项(event 重复)不产出 issue code;无 provider 侧对账。
6. 无 metrics/告警规则: §16 已述,零监控代码。
7. 无 correlation id 线程化: payment_events 无 request_id;webhook route 不读 x-request-id;checkout 的 requestId 未贯穿到履约/事件。
8. 无 webhook 大小上限: req.text() 无限制,恶意大 body 可压测。
9. 无 stale-order 定时 job: CREATED/PENDING_PAYMENT 订单永不过期(状态 EXPIRED 无任何写入路径;reconcile 只报告 STALE_PENDING 不处理)。
10. 日志缺口: checkout/webhook/refund 零结构化错误日志;webhook 失败只进 payment_events 无告警联动;基础设施层 JSON 日志无 requestId 关联。
11. 事务边界瑕疵: 退款里 markRefundPending/markRefunded 走独立连接,不在退款事务内。
12. 结账收银台死代码: checkout route 不调用 alipayProvider.createCheckout,恒返回 BLOCKED;provider 三出站方法均为 throw 占位。
13. 支付 env 无 fail-fast: PAYMENT_ENABLED/PAYMENT_MODE/ALIPAY_* 不进 assertProductionEnv;webhook 不校验 PAYMENT_ENABLED(关闭支付时已签名的 webhook 仍会履约)。
14. 退款 route 无 rate limit;结账/退款无显式部分失败语义(refund 返回 orderStatus 字段实为退款 status)。
15. 无 provider 侧交易状态对账/双花检测工具;provider_payment_id 唯一仅靠 DB 约束,缺主动巡检。

## 审计结论(供 8-E 实施参考)

1. 下一迁移号必须是 004;迁移靠 pg-schema-bootstrap.mjs 幂等应用,无追踪表,新增迁移需沿用 CREATE ... IF NOT EXISTS / ON CONFLICT 风格。
2. payment_orders.status CHECK 值(10): CREATED, PENDING_PAYMENT, PAID, FULFILLING, FULFILLED, CANCELLED, EXPIRED, FAILED, REFUND_PENDING, REFUNDED;新增状态必须同步 orders.ts 的 OrderStatus 与迁移 CHECK。
3. 恰好一次已由三层幂等硬保证(事件 UNIQUE、provider_payment_id UNIQUE、Ledger idempotency_key="payment:"+orderId UNIQUE),8-E 不得绕过 Ledger 直接改余额。
4. payment_events 不存原始 payload(仅 body_hash sha256),无 redaction 需求;但无 request_id 列,8-E 做 correlation 需加列。
5. 退款当前 UNIQUE(order_id) 单发、无 provider 退款幂等、无生命周期推进;8-E 需将 refunds 表改为多条目 + provider_refund_id 幂等 + 状态机 job。
6. Provider 三出站方法(createCheckout/queryPayment/createRefund)全部是抛 BLOCKED_BY_EXTERNAL_CREDENTIAL 的占位,且 checkout route 根本不调用 createCheckout —— 8-E 若要真支付须同时实现 adapter 与 route 接线。
7. 支付 env(PAYMENT_ENABLED/PAYMENT_MODE/ALIPAY_APP_ID/ALIPAY_PRIVATE_KEY/ALIPAY_PUBLIC_KEY(+_FILE))直接读 process.env,未 fail-fast;webhook 不校验 PAYMENT_ENABLED。
8. admin 授权统一用 requireAdmin()(@/server/auth),但「未登录」与「非 admin」均返回 403;会话为 fp_session httpOnly cookie + token sha256。
9. reconcile-payments.mjs 用 pg 包 + TEST_DB_URL(STAGE8B_DATABASE_URL/--database-url),dry-run 只读 9 项、无 repair —— 8-E「对账升级」应在此扩展并加入 repair 门控。
10. 支付链路(结账/webhook/退款)无 metrics、无结构化错误日志、无 rate limit、无 webhook 大小上限、无 stale-order job;这些是 8-E「支付运营/可观测性」的首要落地对象。
