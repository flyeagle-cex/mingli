- 2026-08-23 **Stage 8-G**:内容/SEO/上线 QA — 学习中心架构(/learn → 5 方法学习中心 → 256 条概念页 + 术语表,全部来自仓库已审校 knowledge 条目,零编造;公开教育内容 ≠ 生产 Rule DB)+ SEO(canonical/metadataBase/sitemap 仅公开页/robots 私有 disallow/X-Robots-Tag 默认 noindex+白名单/share NOINDEX)+ WebSite JSON-LD + OG + 隐私说明/使用条款(LEGAL_REVIEW_RECOMMENDED)+ Analytics 漏斗接线(landing/method/form/reading/interpretation/chat/evidence 七事件,隐私 payload)+ FREE BETA 配置(PUBLIC_BETA_ENABLED 显式,支付独立冻结)+ verify-stage8g **PASS 21/FAIL 0**(含 256 概念页抽样、XSS 探测、死链、漏斗实测);ADR-038~042;docs/stage8g/*;全量回归收尾中;branch stage8g-content-seo-launch-qa @ stage8f 5435296;平台核心(Calculator/Knowledge/Skill/Economy/Payment)语义零修改。
- 2026-08-22 **Stage 8-F**:网站体验打磨 — UX 审计(1 P0 修复:历史重开恢复已保存解读)+ 设计系统收敛(token 硬编码清零/圆角统一/零新依赖)+ 全局导航+文化学习入口(/learn,知识条目索引零编造)+ 方法卡信息密度(需要/结果包含)+ 5 方法页统一体验(TimeZoneSelect/GenerationSteps 阶段加载/阅读模式简洁·深度·学习/EvidencePanel 三层依据/SuggestedQuestions/chat 错误保留重试/塔罗 CSS 牌面)+ 用户中心(我的探索空间/免费额度口径)+ 支付冻结 UX(PAYMENT_ENABLED=false,普通用户无购买入口,基础设施保留)+ admin 分区导航 + 分享页品牌对齐/返回链接 + 移动端静态/无障碍静态断言;verify-stage8f **PASS 34/FAIL 0**(真实 DeepSeek E2E Flow A,usage 计量精确);全量回归进行中;branch stage8f-website-experience-polish @ stage8e d936c76;平台核心零修改(Calculator/Knowledge/Skill/Economy/Payment 语义未动)。
- 2026-08-22 **Stage 8-E**:支付运营层 — PaymentRecoveryService(recoverOrder/recoverStaleOrders,provider 查询强制超时,不可用≠失败)+ 退款状态机(REFUND_REQUESTED/REFUND_PENDING/REFUNDED/REFUND_FAILED/MANUAL_REVIEW)+ 部分退款(sum<=captured 行锁+SUM)+ 会员生命周期(advisory-xact-lock 串行化延期 + 惰性过期)+ 对账 18 项(dry-run 默认,--repair 走 admin recovery API)+ 人工审核队列(manual_reviews + /admin/payments/review UI + action API)+ DB 限流/指标 + payment_operation_audit/payment_recovery_attempts + correlation_id + 日志脱敏 + webhook 加固;verify-stage8e **PASS 44/FAIL 0**(真实 PG + T1-T7 并发实测 + 故障注入;Provider Sandbox BLOCKED_BY_EXTERNAL_CREDENTIAL;Redis/调度器 BLOCKED_BY_ENVIRONMENT;退款政策/SKU 定价 POLICY_CONTENT_REQUIRED 如实);50 脚本全量回归 FAILED_COUNT 0;lint/typecheck/build/diff-check/secret scan PASS;**PASS_WITH_WARNINGS / READY_FOR_STAGE8F**。
- 2026-08-22 **Stage 8-D**:真实支付与会员购买架构 — 支付宝 Primary(ADR-029);SKU 目录+订单状态机+RSA2 验签 Webhook+事件/支付/履约三层幂等+原子履约(Ledger GRANT/会员激活)+固定期会员(延期/过期推导)+admin-only 退款(补偿条目/MANUAL_REVIEW)+支付对账+/pricing+/account/billing+admin 支付面板;verify-stage8d **PASS 20/FAIL 0**(真实 PG+真实 RSA2 单测;真实网关 BLOCKED_BY_EXTERNAL_CREDENTIAL 如实);全量回归+门禁;**PASS_WITH_WARNINGS / READY_FOR_STAGE8E**。
- 2026-08-22 **Stage 8-C**:商业化与使用经济 — Plan/Entitlement/免费额度(UTC 日)/整数 Credits/不可变 Ledger(DB trigger)/Usage 状态机+幂等+并发保护/失败补偿退款/DeepSeek 真实 token 成本核算(CONFIG_REQUIRED)/计量接入 interpret+chat(Truth 层仅计量边界 additive 修改)/用户 usage UI/admin 商业看板+审计授信/reconcile/备份恢复含经济表+经济 hash;verify-stage8c **PASS 22/FAIL 0**;全量回归+门禁;ADR-024~028;docs/stage8c/*(10);**PASS_WITH_WARNINGS / READY_FOR_STAGE8D**(Redis 继承 BLOCKED;支付未实现属预期)。
- 2026-08-21 **Stage 8-B**:真实生产服务集成 — 真实 PostgreSQL 14.23(官方二进制)+ 真实 pg_dump/pg_restore 14.9;真实迁移(817 readings,单事务,悬空 feedback 致命回滚→operator 修复→幂等→817/817 hash);备份/恢复往返+非空拒绝;scram 口令;多客户端双进程共享;生产 fail-fast/fail-closed 实测;verify-stage8b PASS 13/BLOCKED 1(Redis 沙箱无 server)+ 全量回归;ADR-021/022/023;docs/stage8b/*;**PASS_WITH_WARNINGS / READY_FOR_STAGE8C(Redis 真实服务验证待用户本机执行)**。
- 2026-08-19 **Stage 8-A**:生产基础设施加固 — SqlDriver/Postgres schema/迁移 dry-run/备份恢复/RateLimit+Cache 接口/nonce CSP/share 真实 404/生产 env fail-fast/health+observability;verify-stage8a 26/26 + 前序 45/45 回归 + lint/typecheck/build/diff-check PASS;PG/Redis 真实集成 BLOCKED_BY_ENVIRONMENT(§70 如实标注);**PASS_WITH_WARNINGS / READY_FOR_STAGE8B**。
- 2026-08-16 **Stage 6-K**:东方专题深度解读 — Topic Router + Capability Registry + Fact Contract;三 Method × 5 主题 × 3 深度;Liuren 六亲/旬空/三传天将(ADR-016);Bazi 十神/五行守卫 + 格局/喜用神 fail closed;timing 能力边界;UI 专题/深度选择器(不重新排盘);16 条 Topic Knowledge;44 verify + e2e-stage6k 16 checks(真实 DeepSeek 12+)全 PASS;**PASS_WITH_WARNINGS / READY_FOR_STAGE7**。
# PROJECT_STATE — 项目状态文件

> 每次 Harness / Codex 工作结束都更新本文件。

## Current Stage

**Stage 8-G — Content, SEO & Launch QA(进行中;verify-stage8g PASS 21/FAIL 0;学习中心 256 概念页(数据驱动零编造)+ SEO 全链路(canonical/sitemap/robots/私有 noindex/share NOINDEX)+ 隐私/条款 + 漏斗接线 + FREE BETA 配置;支付冻结保持;全量回归与提交收尾中)**
**Stage 8-F — Website Experience & Product Polish(进行中;verify-stage8f PASS 34/FAIL 0;UX 审计 1×P0(历史重开恢复解读)+ 设计系统收敛(硬编码色清零/圆角统一/零新依赖)+ 文化学习入口 /learn + 5 方法页统一体验(阶段加载/阅读模式/证据面板/建议追问)+ 用户中心 SSR + 支付冻结 UX(PAYMENT_ENABLED=false 普通用户零购买入口,基础设施保留)+ admin 分区导航;平台核心零修改;docs/stage8f/*(10)+ADR-034~037;全量回归与提交待收尾)**
**Stage 8-E — Payment Operations Layer(已完成;PASS_WITH_WARNINGS / READY_FOR_STAGE8F;PaymentRecoveryService(Case A-G)+ 退款状态机/部分退款(sum<=captured)+ 会员生命周期(advisory-xact-lock 延期 + 惰性过期)+ 对账 18 项(dry-run 默认,--repair 走 admin recovery)+ 人工审核队列 + DB 限流/指标 + 审计/脱敏/webhook 加固;verify-stage8e 44/0 + T1-T7(真实 PG 并发/故障注入实测);50 脚本全量回归 FAILED_COUNT 0;lint/typecheck/build/diff-check/secret scan PASS;Provider Sandbox BLOCKED_BY_EXTERNAL_CREDENTIAL / Live NOT_RUN / Redis+调度器 BLOCKED_BY_ENVIRONMENT / 退款政策+SKU 定价 POLICY_CONTENT_REQUIRED(如实,不伪造);平台核心零修改;docs/stage8e/*(17)+ADR-031/032/033)**
**Stage 8-D — Real Payments & Membership Purchase(已完成;PASS_WITH_WARNINGS / READY_FOR_STAGE8E;支付宝 Primary + SKU 目录/订单状态机/RSA2 验签 Webhook/三层幂等/原子履约/固定期会员/admin 退款/支付对账;verify-stage8d 20/20;46 脚本+8b/8c/8d 全量回归;lint/typecheck/build/diff-check/秘密扫描 PASS;真实支付调用 BLOCKED_BY_EXTERNAL_CREDENTIAL(如实,不伪造);平台核心零修改)**
**Stage 8-C — Commercialization & Usage Economy(已完成;PASS_WITH_WARNINGS / READY_FOR_STAGE8D;Plan/Entitlement/免费额度/整数 Credits/不可变 Ledger/Usage 保留协议(幂等+并发+失败退款)/DeepSeek token 成本核算;真实 PG 全链路 verify-stage8c 22/22;46 脚本全量回归;lint/typecheck/build/diff-check/秘密扫描 PASS;平台核心零修改(计量边界 additive 透传除外,文档化);无真实支付/无新 Method)**
**Stage 8-B — Real Production Services Integration(已完成;PASS_WITH_WARNINGS / READY_FOR_STAGE8C;真实 PostgreSQL 14.23 + pg_dump/pg_restore 14.9 全部实执行;真实迁移 817 readings(悬空 feedback 致命回滚→operator 修复→幂等→817/817 truth hash);备份/恢复往返+非空拒绝+恢复库 hash 比对;scram-sha-256 口令;多客户端双进程共享持久化;生产运行时 fail-fast/死 Redis fail-closed(429)/degraded health 实测;verify-stage8b PASS 13 / BLOCKED_BY_ENVIRONMENT 1(Redis 真实服务,沙箱无 redis-server)+ Stage 7/8-A/前序全量回归 PASS;lint/typecheck/build/diff-check/秘密扫描 PASS;ADR-021/022/023 + docs/stage8b/*(8 文档)+ docker-compose.stage8b.yml;平台核心零修改)**
**Stage 8-A — Production Infrastructure Hardening(已完成;PASS_WITH_WARNINGS / READY_FOR_STAGE8B;SqlDriver + PostgreSQL schema + 迁移工具(dry-run 真实执行)+ 备份/恢复(真实往返)+ RateLimit/Cache 接口(Redis adapter contract)+ 生产 env fail-fast + nonce CSP + share 真实 404 + health/observability + 部署文档 + ADR-018/019/020;verify-stage8a 26/26 + 前序 45/45 全回归 + lint/typecheck/build/diff-check PASS;PG/Redis 真实集成 BLOCKED_BY_ENVIRONMENT,§70 如实标注;平台核心零修改;零新依赖)**
**Stage 7 — Productization(已完成;PASS_WITH_WARNINGS / READY_FOR_STAGE8;Auth(注册/登录/会话/匿名体验)+ History/Favorites/Share(revoke)/Feedback + Analytics + RateLimit + x-request-id + Admin 监控 + SEO/PWA + 安全加固;零新依赖(ADR-017);Stage 6 全量回归 PASS)**









## Stage 8-E 进度

- [x] 8-E.1 Audit:docs/stage8e/ECONOMIC_INVARIANTS.md(E1-E12)+ PAYMENT_FAILURE_MATRIX.md(27 故障场景)
- [x] 8-E.2 ADR:ADR-031(恢复/对账)/ ADR-032(会员生命周期)/ ADR-033(退款状态机)
- [x] 8-E.3 迁移 004:correlation_id + MANUAL_REVIEW 状态 + refunds 幂等/部分退款索引 + 5 新表(payment_recovery_attempts/payment_operation_audit/manual_reviews/payment_metrics/payment_rate_limits)
- [x] 8-E.4 恢复:PaymentRecoveryService(recoverOrder Case A-G / recoverStaleOrders;provider 强制超时;不可用≠失败)
- [x] 8-E.5 会员:advisory-xact-lock 串行化延期 + 惰性过期(不依赖 cron)+ UNIQUE(source_order_id)
- [x] 8-E.6 退款:状态机 + 部分退款(行锁+SUM)+ recoverRefund 崩溃恢复 + 幂等
- [x] 8-E.7 对账:18 项检查(R1-R18),dry-run 默认,--repair 走 admin recovery API
- [x] 8-E.8 人工审核:manual_reviews 表 + 队列/详情/action API + /admin/payments/review UI
- [x] 8-E.9 可观测/安全:payment_metrics + payment_rate_limits + log-redaction + webhook 加固 + correlation_id + payment_operation_audit
- [x] 8-E.10 门禁:verify-stage8e PASS 44/FAIL 0(+T1-T7)+ 8-C 22/22 + 8-D 20/0 回归 + 50 脚本全量回归 FAILED_COUNT 0 + lint/typecheck/build/diff-check/secret scan 全 PASS
- [x] docs/stage8e/*(16)+ .env.example 支付运营变量
- [x] 边界:Calculator/Knowledge/Skill 零修改;真实网关 BLOCKED_BY_EXTERNAL_CREDENTIAL;Redis/调度器 BLOCKED_BY_ENVIRONMENT;退款政策/SKU 定价 POLICY_CONTENT_REQUIRED

## Stage 8-D 进度

- [x] 8-D.1/8-D.2:STAGE8D_AUDIT.md + STAGE8D_PROVIDER_DECISION.md + ADR-029(Alipay Primary;官方规范 RSA2 验签)
- [x] 8-D.3-8-D.5:003_payments.sql(5 表)+ catalog + PaymentProvider 接口 + AlipayAdapter(验签/解析/网关接口位)
- [x] 8-D.6-8-D.8:checkout API(服务端定价+幂等)+ webhook route(原始 body→验签→事件→校验矩阵→原子履约)
- [x] 8-D.9-8-D.11:payment_events(UNIQUE 事件+支付双幂等)+ 订单状态机(守卫跳转)+ 事务履约
- [x] 8-D.12-8-D.14:CREDIT_PACK→8-C Ledger GRANT(idempotency='payment:'+orderId);MEMBERSHIP→会员激活;100 串行+100 并发重放=1 GRANT 实测
- [x] 8-D.15:admin-only 退款:Provider(阻塞如实)+经济补偿(REFUND 条目);余额不足→MANUAL_REVIEW 实测
- [x] 8-D.16:reconcile-payments.mjs(dry-run;9 项检查;实测 0 问题)
- [x] 8-D.17-8-D.19:/pricing+/account/billing+admin 支付概览/订单查询/退款 API(403/审计实测)
- [x] 8-D.20:伪造 webhook/金额不符/假 success 页/IDOR/客户端价格操纵 实测拒绝
- [x] 8-D.22:备份/恢复含 19 表;支付/经济 hash 两库一致
- [x] 8-D.23:失败注入(伪造签名/金额币种不符/未知订单/重放/并发/余额不足退款)
- [x] 8-D.24:PAYMENT_ENABLED/PAYMENT_MODE 显式;生产 fail-fast 待接入(凭证缺失不伪造)
- [x] 8-D.25:verify-stage8d 20/20;全量回归;门禁
- [x] docs/stage8d/*(13)+ ADR-029/030;.env.example 支付变量;PROVIDER_INTEGRATION.md
- [x] 边界:Calculator/Knowledge/Skill 零修改;无真钱支付执行;无新 Method

## Stage 8-C 进度

- [x] 8-C.1 Audit:docs/stage8c/STAGE8C_AUDIT.md(能力盘点 EXISTS/PARTIAL/MISSING)
- [x] 8-C.2/8-C.3 Plan/Entitlement/Quota:plans+user_plans;注册默认 FREE;UTC 日额度;test 缩放(文档化)
- [x] 8-C.4/8-C.5 Credit/ledger:credit_accounts(投影)+credit_ledger(真相;trigger 禁 UPDATE/DELETE;补偿条目)
- [x] 8-C.6-8-C.10 Usage 协议:RESERVED→CONFIRMED/RELEASED;幂等 UNIQUE;FOR UPDATE 并发;失败补偿退款;reconcile
- [x] 8-C.7 计量:interpret(READING_STANDARD)+chat(CHAT_FOLLOWUP);create/history/favorite/share 零成本
- [x] 8-C.8 成本:model_cost_versions(CONFIG_REQUIRED);真实 token usage 透传(计量边界 additive)
- [x] 8-C.11 滥用保护:并发/幂等/匿名限免/负余额 CHECK;限流(8-B)继续独立生效
- [x] 8-C.12/8-C.13 UI:/account/usage 页 + /api/account/usage(+ledger);admin 商业总览/用户查询/审计授信 + /admin 扩展
- [x] 8-C.14 支付边界:STAGE8D_PAYMENT_BOUNDARY.md(仅契约;无 Provider 实现;无假支付路径)
- [x] 8-C.15 安全:客户端不可信(价格/余额/计划/退款);IDOR/权限实测;经济元数据不含隐私
- [x] 8-C.16 迁移/seed:002_commercial.sql + 002b seed(生产安全:无假 MEMBER/无 test 额度)+ 历史用户 FREE 回填
- [x] 8-C.17 门禁:verify-stage8c 22/22;备份/恢复含经济表 + 经济 hash 一致;全量回归;工程门禁
- [x] docs/stage8c/*(10)+ ADR-024~028
- [x] 边界:Calculator/Knowledge/Skill 零修改;计量边界 additive 透传文档化(§107)

## Stage 8-B 进度

- [x] 8-B.1 环境契约:INFRA_MODE/DATABASE_URL(+SSL/POOL/超时)/REDIS_URL(+超时);生产缺配置 fail-fast;.env.example
- [x] 8-B.2 PostgresSqlDriver(pg 8.x):冻结 SqlDriver 契约/参数化/Pool/事务/shutdown;serverExternalPackages
- [x] 8-B.3 Schema 实执行:7 表/PK/UNIQUE/CHECK/FK/索引 + 负向(23505/23514/23503)+ 级联 + scram 认证
- [x] 8-B.4 Repository/Store 实库语义:PostgresReadingRepository + typed 产品存储;RETURNING delete 修复;接口异步化(ADR-022)
- [x] 8-B.5 真实迁移:dry-run→execute(817 readings,0.48s 单事务)→幂等重跑→817/817 truth hash;孤儿 meta 15 跳过;feedback 6 悬空致命回滚→operator 修复工具→通过
- [x] 8-B.6 迁移故障实测:DB 不可达/认证/中途回滚/duplicate/无效 FK/malformed 致命/悬空致命/部分状态幂等
- [x] 8-B.7/8-B.8 Redis 适配器(代码就绪):RedisCacheStore(TTL/namespace/version/hash key)+ RedisRateLimitStore(Lua 原子);15 限流调用点接线;真实服务 BLOCKED_BY_ENVIRONMENT
- [x] 8-B.9 多实例:两独立进程/连接共享 PG 持久化(hash 一致);Redis 部分 BLOCKED
- [x] 8-B.10 生产接线:instrumentation fail-fast(edge-safe)+ initInfrastructure;生产禁回退(缺 REDIS_URL 启动失败实测)
- [x] 8-B.11 Health/readiness:真实探测;DB down→503;Redis down→200 degraded(ADR-023)
- [x] 8-B.12/8-B.13 真实 pg_dump 备份(767KB,sha256 manifest)+ pg_restore 往返(55433,7 表行数一致)+ 非空拒绝 + 恢复库 817/817 hash
- [x] 8-B.14 故障策略:ADR-023;生产运行时死 Redis → 429 fail-closed + degraded 实测
- [x] 8-B.15 生产构建运行时 smoke:5 Method create/GET、register/share 200→revoke 真实 404、feedback/history;全实体直接 SQL 验证在 PG
- [x] 8-B.16 回归:verify-stage8b PASS 13/BLOCKED 1;Stage 7/8-A/前序全量;lint/typecheck/build/diff-check/秘密扫描;vitest BLOCKED(EPERM)
- [x] docs/stage8b/*(8)+ ADR-021/022/023 + docker-compose.stage8b.yml + verify-stage8b-redis.mjs(用户本机 Redis)
- [x] 边界:Calculator/Knowledge/Skill/LLM 零修改;无新 Method/无支付/无云账户;Redis 真实服务 BLOCKED 如实标注

## Stage 8-A 进度

- [x] 8-A.1 Audit:docs/stage8a/STAGE8A_AUDIT.md(状态矩阵;6 警告→子阶段映射)
- [x] 8-A.2 PostgreSQL:server/db/sql-driver.ts(SqlDriver 参数化接口)+ migrations/001_init.sql(7 表/约束/索引/FK 级联)+ postgres-store.ts + postgres-reading-repository.ts
- [x] 8-A.3 迁移:scripts/migrate-stage7-to-postgres.mjs(幂等/校验/快照 hash;源只读;dry-run 对真实数据执行;10 孤儿 meta 识别为跳过警告)
- [x] 8-A.4 Repository 抽象验证:FileSystem == InMemory == PG 同语义;snapshot immutable 实测
- [x] 8-A.5 分布式限流/缓存:server/infra.ts RateLimitStore + CacheStore 接口 + ProcessLocal 实现 + 版本化 key(禁缓存私有数据);ADR-019
- [x] 8-A.6 Auth 加固:assertProductionEnv 生产 fail-fast(AUTH_SECRET/DEEPSEEK_API_KEY/APP_URL)+ instrumentation.ts 启动校验
- [x] 8-A.7 Admin 模型:ADR-020(角色持久化/服务端校验/ADMIN_EMAILS bootstrap 语义/审计)
- [x] 8-A.8 CSP:middleware nonce CSP 全路由覆盖(script-src nonce;style unsafe-inline 文档化)+ x-request-id
- [x] 8-A.9 Share 语义:/share/[token] route handler 真实 404(撤销/无效/缺失);不暴露隐私输入
- [x] 8-A.10 备份/恢复:backup/restore 脚本(manifest;拒绝覆盖非空;往返实测)+ BACKUP_RESTORE.md(pg_dump 流程文档化)
- [x] 8-A.11 Observability:/api/health(liveness+readiness+storage)+ STAGE8A_OBSERVABILITY.md
- [x] 8-A.12 部署:DEPLOYMENT.md + .env.example(DATABASE_URL/REDIS_URL/APP_URL)+ .gitignore(.backups)
- [x] 8-A.13 门禁:verify-stage8a 26/26 + 前序 45/45 回归 + lint/typecheck/build/diff-check/秘密扫描 PASS
- [x] docs/stage8a/*(11 文档)+ ADR-018/019/020
- [x] 边界:Calculator/Knowledge/Skill/LLM 零修改;无新依赖;无新 Method/无支付
- [x] 环境受限如实标注:PG/Redis 真实集成与 vitest = BLOCKED_BY_ENVIRONMENT(§70)

## Stage 7 进度

- [x] 7-A Audit:docs/stage7/STAGE7_AUDIT.md(状态矩阵/风险/选型)
- [x] 7-B Persistence:JsonStore(.data/stage7/;Users/Sessions/ReadingMeta/Favorites/Shares/Feedback/Analytics/Errors)+ JSONL 事件;原子写;接口与 Stage 8 迁移兼容
- [x] 7-C Auth:注册/登录/登出/me;scrypt+timingSafeEqual;httpOnly cookie 会话(30d);匿名体验保留
- [x] 7-D History:/account/history + GET/DELETE /api/account/readings;快照重开(不重新排盘,§44 成本保护)
- [x] 7-E Favorites+Share:/api/readings/[id]/favorite·share;/share/[token] 公开页;Private by default;32B token;revoke 立即失效
- [x] 7-F Feedback:/api/readings/[id]/feedback(5 类型+rating+comment;不修改生产规则)
- [x] 7-G Analytics:trackEvent(fire-and-forget;最小字段);/api/analytics/track;失败不阻断业务
- [x] 7-H RateLimit:login/register/feedback/share 独立限流(复用 FixedWindowRateLimiter)
- [x] 7-I 监控:x-request-id(middleware)+ 结构化错误 JSONL + /admin + /api/admin/overview(服务端 role 校验)
- [x] 7-J SEO/PWA:sitemap/robots/OG/manifest+icon;/account /admin /login /register noindex;公开页 index
- [x] 7-K 安全:CSP+nosniff+frame-deny 等响应头;secrets server-only;.env.example;授权矩阵(User A≠B;匿名隔离)
- [x] 7-L 回归:verify-stage7 29/29 + e2e-stage7 14/14(Flow A-E,真实 chat)+ 前序 44 verify 全 PASS;lint/typecheck/build/diff-check PASS
- [x] docs/stage7/*(AUDIT/ARCHITECTURE/SECURITY/DATA_MODEL/TEST_REPORT/COMPLETION)+ ADR-017
- [x] 平台边界未破坏:Calculator/Knowledge/Skill/LLM 零修改;产品化能力全部包裹在 Pipeline 外围

## Stage 6-K 进度

- [x] WP-A Topic Router:GENERAL/STUDY/CAREER/WEALTH/RELATIONSHIP 中文别名路由(§6-8);只决定讨论主题,不判断命理事实
- [x] WP-B Capability Registry:bazi(dayun/transit)/liuren(liuqin/generals/xunkong)/meihua(无子能力);timing 未实现 → Capability Boundary 确定性回复(§9-10)
- [x] WP-C Bazi Deep Topics:十神/五行/大运 deterministic 审计;TEN_GOD_CONFLICT + ELEMENT_RELATION_CONFLICT + 格局/喜用神/强弱 fail closed(§12-23)
- [x] WP-D Liuren Deep Topics:六亲(官鬼/父母/兄弟/妻财/子孙)+ 三传天将 + 旬空 deterministic Features(ADR-016);LIUQIN_CONFLICT/TRANSMISSION_GENERAL_CONFLICT;应期/八字十神术语 fail closed(§24-36)
- [x] WP-E Meihua Deep Topics:Truth 不变;五主题契约 + Topic Knowledge;Topic Separation(§37-41)
- [x] WP-F 三种深度:concise/standard/deep(300-500/800-1600/1800-3000 字);token 预算按深度;anti-boilerplate(§42-46)
- [x] WP-G/H 人类可读 Evidence + Fact Contract(allowed/notAvailable 注入每次 prompt;§47-55)
- [x] WP-I Guard:Truth/Feature/Unsupported/Wrong-Method/Capability 全覆盖;fail closed + 有界再生成 1 次(§56-60)
- [x] WP-J Decision Boundary 扩展到 Bazi chat;文化主题允许深入;timing 边界三 Method 生效(§61-63)
- [x] WP-K UI:专题选择器(综合/学业/事业/财运/感情)+ 深度选择器(简要/标准/深入);Topic 切换 same readingId 不重新排盘;topicSections 渲染(§64-67)
- [x] WP-L Topic Knowledge:16 条(bazi 5 + liuren 6 + meihua 5,verified,source 可追溯)
- [x] 新 Verify ×5(26/20/21/11/14 checks)+ e2e-stage6k(16 checks,真实 DeepSeek 12+ 次)
- [x] 全量回归:44 verify 脚本 PASS;lint/typecheck/build/git diff --check PASS
- [x] stage6k_summary.json + stage6k_topic_matrix.json + stage6k_fact_contract_report.json + stage6k_interpretation_quality.json + STAGE6K_REPORT.md
- [x] Platform core 仅 additive 2 行(topic 透传);Meihua/Liuren/Bazi Truth 未改

## Stage 6-J 进度

- [x] WP-A Decision Boundary(共享):everyday/health/legal-emergency/high-risk-financial 现实决策 → 确定性中文回复(不调 LLM);cultural 照常;接入 meihua/liuren chat + interpret policy
- [x] Meihua 解读去重(WP-B):summary ≤4 句点题;hexagram/change/bodyUse 分节职责;prompt + repair + SKILL 同步;E2E 无 ≥24 字重复段
- [x] Meihua 技术字段人类可读(WP-C/D):查看技术信息折叠(divinationId/engine/verificationStatuses/featureIds);为什么这么说?(盘面事实/采用规则/参考依据)
- [x] China-wide Location(WP-E):31 省级 + 335 地级行政区(全部地级市/自治州/地区/盟)+ 2072 别名;seed + generate-china-admin 受控生成;Resolver v2;GET /api/locations/china?q= 搜索;UI 候选列表
- [x] Asia/Shanghai 展示修复(§24):主视图「南京市 · 江苏省 · 北京时间 UTC+8」;IANA 仅技术折叠区
- [x] WP-F relationOfFiveElements 唯一五行关系函数 + 相生/相克表冻结(§27/§28);transmissionRelations/lessonRelations deterministic Features(§29/§30)
- [x] WP-G ELEMENT_RELATION_CONFLICT 守卫(§32/§33):辰土生寅木 等错误关系 fail closed;错误五行标注(午土)拒绝
- [x] WP-H 未计算事实 fail closed(§34):驿马/劫财/印星/十神/六亲/神煞/流年 非否定出现 → error;negation-aware;meihua 同样覆盖
- [x] 模型输出容错:四课窗口校验(格式多变)+ featureId 子序列匹配;10× 真实 interpret 稳定性 10/10
- [x] 新 Verify:verify-liuren-element-relations(25)/verify-liuren-supported-facts(12)/verify-decision-boundary(18)/verify-china-location(64)/verify-meihua-human-interpretation(5)/verify-stage6j(14);e2e-stage6j 17 checks(真实 DeepSeek)
- [x] 全量回归:39 verify 脚本 PASS;lint/typecheck/build/git diff --check PASS
- [x] stage6j_summary.json + stage6j_location_coverage.json + stage6j_interpretation_quality.json + STAGE6J_REPORT.md
- [x] Platform core(packages/interpretation-core/src/platform/)0 修改;Meihua/Liuren Truth 未改

## Stage 6-I 进度

- [x] 问题 A(Meihua 消失):全表面真实复测(Home/East/详情/API/runtime 全 PASS)→ 当前构建无消失;根因 = 用户所见为 6-H 修复前旧部署(pre-6-H meihua=coming-soon 漂移)
- [x] Meihua 防再漂移:verify-method-exposure 新增「meihua 固定集合」四重显式断言(8→9);verify-stage6i-product-regression 大厅徽标 live 断言;E2E-01..04(number/time/interpret/chat 真实模型)
- [x] 问题 B(Liuren 只能上海):复现 root cause = UI 只有「时区 (IANA)」英文框(默认 Asia/Shanghai)+ validation 拒绝非 IANA + API 静默忽略 city;Calculator 不依赖经纬度(§24 审计)
- [x] 问题 C(必须英文):同上字段;中文城市名被 isValidTimezone 拒绝
- [x] Chinese Location Resolver:packages/method-core/src/location/chinese-cities.ts(纯程序化,无 LLM);8 城市 registry + 中英文别名;未匹配 → null 零回退(§14)
- [x] Liuren 输入契约:city 字段(可选,中文优先);city 优先 timezone(冲突 warning);无 city 旧契约兼容(默认 Asia/Shanghai)
- [x] Liuren API:路由解析 city → 400 VALIDATION_ERROR 中文结构化错误(不扩展平台错误码);响应含 location 元数据;ValidationError 字段级消息透出
- [x] Liuren UI:城市(选填,中文优先)输入 + placeholder「请输入城市,例如:南京、北京、昆明」;结果页显示「起课位置:南京市 · 江苏省(Asia/Shanghai)」;移除英文 IANA 框
- [x] 文案一致:首页「五种探索方式」;东方入口「八字、大六壬、梅花易数」;/east metadata 同步
- [x] 新 Verify:verify-chinese-location(38 checks)+ verify-stage6i-product-regression(37 checks);e2e-stage6i(E2E-01..15 + §49 矩阵,24 checks,真实 DeepSeek ×8)
- [x] Liuren Truth 不变性断言:同占时不同城市盘面完全一致(§32)
- [x] 全量回归:33 verify 脚本 PASS;lint/typecheck/build/git diff --check PASS
- [x] stage6i_location_report.json + stage6i_summary.json + STAGE6I_REPORT.md
- [x] Platform core(packages/interpretation-core/src/platform/)0 修改

## Stage 6-H 进度

- [x] 产品曝光审计(WP-A):5 production(astrology/bazi/liuren/tarot/meihua)+ 8 coming-soon;前端状态与 runtime/API 双真源漂移修复
- [x] 问题 A — Astrology 页面报错:evidence 契约漂移(6-B 数组 → 6-C Record)修复;create 返回 34-item 证据数组 + verification 独立字段;白屏消除
- [x] 问题 B — 东方入口状态:Liuren/Meihua → production(立即体验);Ziwei/Liuyao/Qimen → coming-soon(无 runtime,不得假装可用)
- [x] 问题 C — Liuren interpret 500:FOUR_LESSONS_CONFLICT pair 格式("第N课X加Y")误报修复(consistency.ts);库级 retest OK
- [x] MethodPublicStatus 机制(§8):production/beta/coming-soon/hidden;methods.ts 单一真源 + ctaLabel
- [x] MethodGrid/MethodStatusBadge/detail page 消费 publicStatus;production→立即体验;coming-soon→功能探索中
- [x] East 页:东方三大体系(Bazi/Liuren/Meihua);首页/大厅链接全部真实可点击
- [x] verify-method-exposure.mjs(8 checks):production⇒runtime+API+页面+无 coming-soon;反向 coming-soon 无 runtime(防再漂移 Gate)
- [x] verify-stage6-product-gate.mjs(3 checks):静态 gate + 5 页面可见/可点击 + 5 create/get/delete
- [x] e2e-product-exposure-6h.mjs:Browser E2E-01..15(32 checks)全 PASS(五方法 interpret/chat 真实 DeepSeek)
- [x] Next 15 route.ts 生成类型 TS2344 修复(errorResponse 去导出,5 routes);Button variant outline→ghost(4 组件)
- [x] 全量回归:31 verify 脚本全 PASS;typecheck/lint/build/git diff --check PASS
- [x] stage6h_product_exposure_report.json + stage6h_summary.json + STAGE6H_REPORT.md
- [x] Platform core(packages/interpretation-core/src/platform/)0 修改

## Stage 6-G 进度

- [x] Meihua 审计(WP-A):全新构建;V1 起卦模式冻结为 number + time(§8)
- [x] 八卦 Registry(§15):先天卦数 1-8,trigramId 唯一;64 卦 Registry(§16):King Wen 序列,hexagramId 唯一
- [x] Divination Engine(WP-B):number(mod 8/mod 6,余数 0 → 坤/动爻 6)+ time(农历年支序+月+日+时辰);变卦 flip 动爻;互卦 2-4/3-5 爻;体用(IMPLEMENTED)
- [x] Meihua Schema(WP-C):packages/schemas/src/meihua.ts;复用公共 VerificationStatus
- [x] Deterministic Features(WP-D):extractMeihuaFeatures;meihua.* 白名单
- [x] Knowledge MVP(WP-E):20 条(8 八卦 + 11 概念 + 1 规则)+ SOURCES;现代书不进入 Production(§28)
- [x] Query-aware Evidence(WP-F):retrieval.ts;methodId=meihua 强制
- [x] Five-Method Isolation(§30):Astrology/Bazi/Liuren/Tarot/Meihua 证据/Feature/Skill 全隔离
- [x] Meihua Skill(WP-G):skills/eastern/meihua/core-reading(HARD RULES + 非宿命化边界)
- [x] Consistency Guard(WP-I):UPPER/LOWER_TRIGRAM/ORIGINAL_HEXAGRAM/MOVING_LINE/CHANGED_HEXAGRAM/DIVINATION_ID_CONFLICT + 非法引用/跨方法证据;fail closed
- [x] Prompt Injection(§37):Change moving line 无效
- [x] MethodRuntime 注册(WP-J):meihua + 前四 Method;platform core 零修改
- [x] Meihua API(WP-K):POST create / GET [id] / interpret / chat / delete;禁止自由文本猜数起卦
- [x] Meihua UI(WP-L):MeihuaReadingPage(起卦方式 → 卦象/六爻渲染/动爻高亮 → 解读 → 追问);Frontend 零 Truth
- [x] Meihua Chat(WP-M):同 divinationId,不重算;多轮 chat 回归
- [x] E2E-01..13 全 PASS(真实 DeepSeek);前四 Method 全量回归 29/29 PASS
- [x] Stage 6 Five-Method Platform Gate(§55):5 注册/5 create/get/delete/重启恢复/共享模块 — PASS
- [x] Platform Reuse Audit:STRONG_REUSE(stage6g_platform_reuse_report.json;platform core 0 修改)
- [x] ADR-015(Meihua Divination Truth Model)
- [x] STAGE6G_REPORT.md + stage6g_summary.json + stage6_platform_final_report.json(Stage 6 Overall: COMPLETE, 5/5)

## Stage 6-F 进度

- [x] Canonical Deck(WP-A):Rider–Waite–Smith style 78 张(22 Major + 56 Minor),cardId 稳定主键
- [x] Spread Registry(WP-B):single-card + three-card-past-present-future(past/present/future)
- [x] Controlled Draw Engine(WP-C):drawTarot(spreadId/orientationMode/randomness);crypto(生产)/seeded-test(可复现);without replacement;orientation 引擎决定;immutable Draw State
- [x] Randomness Regression(§44):同 seed 同输出;golden-001 回填真实 seeded expected
- [x] Tarot Schema(WP-D):packages/schemas/src/tarot.ts;复用公共 VerificationStatus
- [x] Deterministic Features(WP-E):extractTarotFeatures;tarot.* 白名单;无人生结论
- [x] Knowledge MVP(WP-F):89 条(22 major + 56 minor + 4 suit + 4 position + 3 rules)+ SOURCES;项目自建摘要;现代牌义书不进入 Production(§8)
- [x] Query-aware Evidence(WP-G):retrieval.ts;methodId=tarot 强制
- [x] Four-Method Isolation(§21):Astrology/Bazi/Liuren/Tarot 证据/Feature/Skill 全隔离
- [x] Tarot Skill(WP-H):skills/western/tarot/core-reading(HARD RULES + 非宿命化边界)
- [x] Consistency Guard(§25-26):CARD/ORIENTATION/POSITION/SPREAD/DRAW_ID_CONFLICT + INVALID_FEATURE_REF/WRONG_METHOD_EVIDENCE/UNSUPPORTED_FACT_CLAIM;fail closed
- [x] Prompt Injection(§28):Redraw the cards 无效
- [x] MethodRuntime 注册(WP-J):tarot + astrology + bazi + liuren 四 Method;platform core 零修改
- [x] Tarot API(WP-K):POST create / GET [id] / interpret / chat / delete;不接受客户端指定牌
- [x] Tarot UI(WP-L):TarotReadingPage(牌阵/正逆位/问题 → 翻牌 → 解读 → 追问);Frontend 零 Truth
- [x] Tarot Chat(WP-M):同 drawId,不重抽;多轮 chat 回归
- [x] E2E-01..12 全 PASS(真实 DeepSeek);前三 Method 全量回归 26/26 PASS
- [x] Platform Reuse Audit:STRONG_REUSE(stage6f_platform_reuse_report.json;platform core 0 修改)
- [x] ADR-014(Tarot Controlled Draw Truth Model)
- [x] STAGE6F_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_G)+ stage6f_summary.json

## Stage 6-E 进度

- [x] Liuren Calculator 自研并冻结(WP-A/§7):天地盘/四柱干支/月将(中气定将)/占时/四课/三传九宗门/贵人/十二天将(ADR-008 冻结口径)
- [x] Liuren Chart Schema(WP-B):packages/schemas/src/liuren.ts;复用公共 VerificationStatus
- [x] Deterministic Feature Extractor(WP-C):method-core/src/liuren/features.ts;稳定 featureIds 白名单(liuren.*)
- [x] Knowledge MVP(WP-D):knowledge/liuren 18 条 + SOURCES,全部 provenance
- [x] Query-aware Evidence(WP-E):retrieval.ts;methodId=liuren 强制;coverage 指标
- [x] Three-Method Isolation(P0):Astrology/Bazi/Liuren 证据/Feature/Skill 全隔离
- [x] Liuren Skill(WP-F):skills/eastern/liuren/core-reading(HARD RULES + 安全边界)
- [x] Consistency Guard(WP-G):FOUR_LESSONS/THREE_TRANSMISSIONS/INITIAL_TRANSMISSION/LESSON_TYPE/MONTH_GENERAL/NOBLEMAN_CONFLICT + INVALID_FEATURE_REF/WRONG_METHOD_EVIDENCE/UNSUPPORTED_FACT_CLAIM;fail closed
- [x] Prompt Injection Boundary(§24):恶意 evidence 不改变课盘 Truth
- [x] MethodRuntime 注册(WP-H):liuren + astrology + bazi 三 Method 并存;platform core 零修改
- [x] Liuren API(WP-I):POST create / GET [id] / interpret / chat / delete
- [x] Liuren UI(WP-J):LiurenReadingPage(结构化表单 + 天地盘/四课/三传/解读/追问)
- [x] E2E-01..10 全 PASS(真实 DeepSeek);Astrology + Bazi 全量回归 24/24 PASS
- [x] Platform Reuse Audit:STRONG_REUSE(stage6e_platform_reuse_report.json;platform core 0 修改)
- [x] ADR-008(大六壬计算口径冻结)
- [x] STAGE6E_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_F)+ stage6e_summary.json

## Stage 6-D 进度

- [x] Bazi Calculator 审计并冻结(WP-A):四柱/五行/十神/大运(56 VERIFIED Golden + 74 Regression;十神 100 组合全表一致)
- [x] Bazi Reading Schema(WP-B):packages/schemas/src/bazi-reading.ts;复用公共 VerificationStatus
- [x] Deterministic Feature Extractor(WP-C):method-core/src/bazi/features.ts;稳定 featureIds 白名单;Feature 层无人生结论
- [x] Knowledge MVP(WP-D):knowledge/bazi 70 条,全部 provenance
- [x] Query-aware Evidence(WP-E):retrieval.ts;methodId=bazi 强制;coverage 指标
- [x] Cross-Method Isolation(P0):Bazi↔Astrology evidence/feature/skill 全隔离
- [x] Bazi Skill(WP-F):skills/eastern/bazi/core-reading(HARD RULES + 安全边界)
- [x] Consistency Guard(§16):FOUR_PILLAR_CONFLICT/DAY_MASTER_CONFLICT/INVALID_FEATURE_REF/WRONG_METHOD_EVIDENCE/UNSUPPORTED_FACT_CLAIM;fail closed
- [x] Prompt Injection Boundary(§17):恶意 evidence 不改变 Calculator Truth
- [x] MethodRuntime 注册(WP-G):bazi + astrology 并存;共享 lifecycle/repository/observer/error/rate-limit/provider 全复用;platform 核心零修改
- [x] Bazi API(WP-H):POST create / GET [id] / interpret / chat / delete
- [x] Bazi UI:BaziReadingPage(结构化表单 + 四柱/日主/五行/十神/解读/追问);旧 Mock 组件移除
- [x] E2E-01..10 全 PASS(真实 DeepSeek);Astrology 全量回归 22/22 PASS
- [x] Platform Reuse Audit:STRONG_REUSE(stage6d_platform_reuse_report.json)
- [x] STAGE6D_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_E)+ stage6d_summary.json

## Stage 6-C 进度

- [x] WP-A Repository+Persistence:FileSystemReadingRepository(重启恢复)+ InMemory;create/read 共享实例(E2E 修复跨实例不可见)
- [x] WP-B Lifecycle + MethodRuntime:registerAstrologyRuntime 适配公共 contract;create/interpret/chat/delete 全在 service 层
- [x] WP-C Query-aware Evidence:retrieveAstrologyEvidenceByQuery(中英映射/feature 优先/保守回退/coverage 指标);chat 用 selectedEvidence
- [x] WP-D Reliability:PlatformErrorImpl + statusOf + isRetryable;withBoundedRetry(绝不重试 deterministic rejection)+ withTimeout;FixedWindowRateLimiter(429,create/interpret/chat 接入);ValidationError→400;guard-fail 不持久化
- [x] WP-E Observability:PlatformObserver(requestId/事件/计时)+ redact(脱敏)+ VersionAudit 落地(reading/interpretation 记录)
- [x] WP-F Privacy:PII 最小化(birthPlaceLabel 不落盘);prompt injection 边界;secrets 不进 response
- [x] WP-G SVG Wheel:AstrologyWheel 纯可视化(不计算任何角度;(270-lon) 映射与验证器一致);ReadingPage 渲染
- [x] 验证:verify-astrology-production 27/27 + verify-astrology-wheel 7/7;21 项 verify 全 PASS;lint/typecheck/build PASS;E2E-01..09 全通过(真实 DeepSeek)
- [x] 性能:chat evidence 注入削减 ~90%(34→1-6 items;1081→40-239 chars)
- [x] STAGE6C_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_D)+ stage6c_summary.json

## Stage 6-B 进度

- [x] 防回归基线:verify-astrology-regression 9/9(ASC 180°/Placidus/高纬/Pluto 诚实)
- [x] Chart Schema freeze:AstrologyReading + VerificationStatus 枚举(VERIFIED/VERIFIED_DERIVED/IMPLEMENTED/UNVERIFIED/REJECTED)
- [x] Feature Extractor(确定性):sun/moon/asc/mc sign、planet-sign/house、aspects、angular、元素/模式、stellium;同 chart 同 feature
- [x] Astrology Knowledge 43 条(planets/signs/houses/angles/aspects/synthesis;全部 sources/provenance/reviewStatus)
- [x] Evidence Retrieval:feature → bundle(34 items/chart,coverage 0.87;missing → warning 不捏造)
- [x] Astrology Skill:skills/western/astrology/core-reading(HARD RULES:不重算/不改盘/不冒充 VERIFIED/不绕过高纬拒绝)
- [x] Interpretation pipeline:concise/detailed/learning;consistency guard(ASC_CONFLICT/INVALID_FEATURE_REF);citation trace
- [x] API:/api/readings/astrology + [id] + interpret + chat(同一 chartId;错误模型:INPUT_INVALID/DST/LATITUDE_UNSUPPORTED 等)
- [x] Frontend:AstrologyReadingPage(表单→摘要→行星→角度→宫位→相位→解读→为什么这么说→追问;verification 徽标)
- [x] Chat:复用 chartId + immutable chart;不重新排盘
- [x] 验证:verify-astrology-vertical-slice 20/20;19 项 verify 全 PASS;lint/typecheck/build PASS;真实 E2E(create/get/interpret/chat + 错误)全通过
- [x] STAGE6B_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_C)+ stage6b_summary.json

## Stage 6-A.1 进度

- [x] 独立验证源:astronomia VSOP87B+ELP2000+IAU82(SOURCE_A)+ 独立参考实现(SWE 算法,SOURCE_B)+ CNHJS Unlicense(SOURCE_C,dev-only)
- [x] **发现并修复 2 个 Calculator bug**(§86):① ASC 公式 180° 错误(返回 DSC 而非 ASC);② Placidus 中间宫系统性偏差(3-160°,旧半弧简化对 2/3/5/6/8/9/11/12 错误)。改用 Swiss Ephemeris 权威算法(pole-height 迭代 + Asc1/Asc2)修复
- [x] 35 完整 charts fixtures(跨 East Asia/Europe/N.America/S.Hemisphere/Equator/High-lat/DST/±180°/near-0/时间精度);含 Moon(ELP2000,35/35,maxErr 0.0149°)
- [x] verify-astrology-golden 升级:315 行星 + 35 Moon + 35 ASC + 35 MC + 420 house cusps + 350 planet-house 全 PASS;ASC/MC/houses maxErr <0.014°
- [x] verify-astrology-houses 12/12(独立对拍/结构/高纬不静默 fallback/收敛/planet assignment)
- [x] ADR-013 修正记录(ASC + Placidus bug 修复);THIRD_PARTY 登记 CNHJS
- [x] 全回归:17 verify 全 PASS;Bazi + platform gate 无破坏;lint/typecheck/build PASS;API smoke 5/5(ASC 修复后正确);determinism 100 次;TZ 独立
- [x] STAGE6_A1_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_B)

## Stage 6-A 进度

- [x] Dependency Admission:astronomy-engine@2.1.19(MIT,零依赖,不捆绑 Swiss Ephemeris)APPROVED;astronomia@4.2.0(MIT)dev-only 独立对拍;Swiss Ephemeris REJECTED(AGPL+native);THIRD_PARTY 更新
- [x] ADR-013 冻结:Tropical/Natal/Geocentric/Placidus/10 星/5 major/Orb(8/8/8/7/6)/IANA tz/DST reject/坐标约定/1600-2200 范围
- [x] Calculator:时区归一化(Intl+DST 歧义/不存在拒绝)/JD/10 星(astronomy-engine)/ASC/MC/Placidus 12 宫/行星入宫/5 major aspects/evidence/provenance
- [x] schemas:AstrologyInput + AstrologyChartData(正式进入 packages/schemas)
- [x] Method Adapter 注册 + POST /api/calculators/astrology + UI(/method/astrology Calculator Beta:行星表/角度/宫位/相位)
- [x] verify-astrology-calculator 26/26(输入校验/UTC/JD/行星/角度/宫位/相位/确定性/高纬/契约)
- [x] verify-astrology-golden 48/48(独立对拍 astronomia;MAX 0.0172°;Planet VERIFIED;ASC/MC/Houses IMPLEMENTED+人工核验)
- [x] API smoke 5/5 charts + 错误语义(DST 422/高纬 422/非法 400);确定性 100 次一致;TZ 独立
- [x] 全回归:16 verify 全 PASS;Bazi + platform gate 无破坏;lint/typecheck/build PASS
- [x] STAGE6_A_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE6_B)

## Stage 6-0 V2 进度

- [x] Method/Domain Coupling Audit(§7-11):A/B/C 三分类 + relationship-specific/domain-generic/partial
- [x] ReadingSession<TChart> 泛化 + session.domains['methodId.domainId'] 通用存储(§22/§43/§87)
- [x] Domain Runtime(interpretation-core/src/domain/runtime.ts):MethodDomain 契约 + DomainRegistry + resolveDomainIntent(contextual) + ensureDomainOnSession(lazy) + dispatchDomainChat(§46-47 冻结)
- [x] bazi.relationship 注册为第一个 MethodDomain(自动注册,幂等);chat route 改用 dispatchDomainChat
- [x] Fake Method Probe(probe,非四柱 chart)+ Fake Domain Probe(probe.topic-x:generic→intent→lazy→same session→chat)均 PASS
- [x] verify-platform-replication-gate 17/17(FortuneChart 泛型/Provider/Session generic/Domain Registry/lazy enrichment/dispatch/probe/knowledge+skill isolation)
- [x] ADR-012(Method Platform + Domain Platform 边界);docs/METHOD_CAPABILITY_MATRIX.md + DOMAIN_CAPABILITY_MATRIX.md + PLATFORM_REPLICATION_SPEC.md
- [x] Bazi 全回归 14 个 verify 全 PASS(含 verify-bazi-runtime 红线 13/13);lint/typecheck/build PASS
- [x] STAGE6_0_PLATFORM_DOMAIN_REPLICATION_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_SECOND_METHOD)

## Stage 5-C Runtime Hotfix 进度

- [x] 根因:core session(普通解读)问关系问题 → chat 按 session.relationship 分发走 generic chat → 5 个 QA 症状(只回大运/说不支持地支关系/地点无模板/只答时间仍 dump/总结退化为五行十神)
- [x] Fix A:knowledge mapping 补 bazi.relationship.* 映射 + context preferTopics(关系条目不被 12 条截断)
- [x] Fix B:chat 意图感知分发(classifyBaziIntent)+ ensureRelationshipOnSession(core session 从 immutable chart 现算 features 挂同一 canonical session)
- [x] Fix C:relationship-chat planner 按 intent 限制 section(时机只列窗口/关系引用实际结构/无数据诚实说明/禁 generic dump/禁"不支持合冲刑害")
- [x] verify-bazi-runtime 13/13(新增集成回归)
- [x] 真实 HTTP 6 轮连问 9/9 PASS(时机/地支关系/地点/只答时间/总结/为什么);Calculator 核对:寅申冲刑 = 实际输出,辰无关系被如实说明;无 fake year/relation/dump;citation 100%
- [x] 全回归:lint/typecheck/build PASS;12 个 verify 脚本全 PASS;git diff --check 干净
- [x] STAGE5_C_RUNTIME_HOTFIX_REPORT.md(Verdict: PASS)

## Stage 5-C Session Hotfix 进度

- [x] 根因:Next.js 每 route 独立打包 interpretation-core → interpret/chat 各持一份 SessionStore Map → chat 永远读不到 → 误报 session_expired(构建产物实证:两 route 各 1 份 class SessionStore,无共享 chunk;生产构建共享 chunk 445 所以 prod 正常,dev 必现)
- [x] 修复:session.ts 用 globalThis 唯一 shared singleton(__FATE_GLOBAL_SESSION_STORE__)+ lookup() 结构化查询(ok/not_found/expired)+ 可注入时钟;chat 路由错误语义 SESSION_ID_MISSING(400)/SESSION_NOT_FOUND(404)/SESSION_EXPIRED(410)
- [x] verify-bazi-session 15/15(create→get→chat→same id;TTL 59min ok/61min expired;未知 id not_found;relationship 挂同一 session;物理双份 dist 拷贝跨 chunk 共享)
- [x] 真实 HTTP smoke 10/10(next start + fetch:排盘→解读→立即追问×2→姻缘专题→时间→互动;无 session expired;错误语义正确)
- [x] 全回归:lint/typecheck/build PASS;12 个 verify 脚本全 PASS;git diff --check 干净
- [x] STAGE5_C_SESSION_HOTFIX_REPORT.md(Verdict: PASS)

## Stage 5-C 进度

- [x] 关系计算器(relations.ts):六合/六冲/三合/三会/刑/害/破 结构存在性(无合化成败);ruleId/sourceRef;verify-bazi-relations 9/9
- [x] 流年计算器(liunian.ts):立春年界(与 ADR-010 一致,liunianGanzhi 取 2/6 12:00 规避交节问题);默认 [now-1, now+10] 有界;verify-bazi-liunian 8/8
- [x] ADR-011(关系/流年口径冻结 + 关系专题域边界)
- [x] Intent 路由器(classifyBaziIntent,支持历史):GENERAL/RELATIONSHIP_* /CONCEPT/RECALC/INJECTION/UNSUPPORTED_DOMAIN;单轮+多轮用例通过
- [x] 关系特征(extractRelationshipFeatures):日支观察位置/相关十神(genderStarMapping=REVIEW_REQUIRED)/日支结构关系/当前大运/时机窗口(attention+evidence,无概率)
- [x] 关系解读管线(runRelationshipAnalysis):chart_facts+关系特征+知识白名单+OUTPUT SCHEMA;校验失败修复一次;守卫失败再修复一次;藏干/婚期/地点/对象特征拦截
- [x] 关系知识条目 7 条(relationship/*):palace/ten-gods/branch-relations/dayun/liunian/limits/gender-note;VALID_TOPICS 加入 relationship
- [x] 关系技能 skill(relationship-reading)+ 同步 .dsh/skills
- [x] StubProvider relationship-aware(解读/聊天两种形状);真实 DeepSeek 冒烟 PASS(意图 RELATIONSHIP_TIMING,窗口 2029/2030/2032/2033/2035)
- [x] API:interpret 支持 domain=relationship(返回 RelationshipInterpretation + session.relationship);chat 路由按 session.relationship 分发到关系聊天(模板短路:地点/对象细节/重排/注入/域外)
- [x] UX:BaziReadingFlow 新增「姻缘专题」tab(RelationshipPanel:时间窗口卡片+证据手风琴+边界限制+守卫状态);FollowUpChat 关系建议 chips
- [x] verify-bazi-relationship 28/28 PASS
- [x] eval-bazi-relationship(真实 DeepSeek):单轮 34/35(97.1%,1 例守卫正确拒绝非法引用)、守卫 0、关系误判 0、引用 276/276(100%);多轮 10/10 sessions、30/30 turns(上下文意图路由全对,模板短路全命中,零守卫命中);Generic-vs-Domain 对比 5 问(domain 按意图路由,generic 泛泛)
- [x] STAGE5_C_REPORT.md(Verdict: PASS_WITH_WARNINGS / RELATIONSHIP_DOMAIN_READY)
- [x] 提交(§126)+ 标注 tag stage5c-relationship-pass
- [x] 全量回归:lint / typecheck / build 全 PASS;verify 11 脚本(7+6+18+130+14+16+17+15+9+8+28)全 PASS;git diff --check 干净

## Stage 2 进度

- [x] `stage1c-pass` tag 冻结(2026-08-14,基于 `aa87e69`)
- [x] ADR-007 执行路线重排(权威路线 = Stage 1-A/B/C 后产品路线;ADR-005 supersede;Stage 3 首个真实 Calculator = bazi)
- [x] Tokens 扩展:水墨衍生色(paper-deep/ink-wash-1~4/seal-deep/gold-soft)+ `--ease-brush` + `--motion-ambient`(既有 token 零改动)
- [x] 宣纸底纹(body 多组极淡 radial-gradient 墨晕,零图片)+ `::selection` 朱砂淡染
- [x] CSS/SVG 轻量动效:InkWashBackground(远山三叠+朱砂日印 / 星野+银月)、笔锋墨线 `brush-in`、标题 `fade-up`、墨渍漂移 `ink-drift`;全部尊重 prefers-reduced-motion
- [x] 全站统一:PageHero / SectionHeading / MethodCard / Navigation / Footer / Header 水墨化
- [x] 重点精修:首页双入口+步骤圆印、东方/西方双大厅(经共享组件零页面改动)、八字页 Hero/文化提示墨框/命盘(四柱竖排+日主朱砂强调+ink-panel)
- [x] 验证:lint / typecheck / build(compile)/ verify-skeleton 7/7 / diff-check / CSS 产物 / 服务端产物 全部 PASS
- [x] STAGE2_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_SCHEMA_REVIEW_GATE)
- [x] 提交并打 checkpoint tag `stage2-pass`(aa52fa8)

## Schema Review Gate 进度

- [x] 冻结基线:git 核查(分支 stage1-ui-prototype / HEAD aa52fa8 = stage2-pass / 工作树干净 / main 未动)
- [x] 修正 Stage 2 验收口径:READY_FOR_STAGE3 → READY_FOR_SCHEMA_REVIEW_GATE(不重写历史)
- [x] 完整审查 Stage 0 冻结 Schema(schemas 5 文件 + method-core adapter/router/errors + web mocks/config/golden)
- [x] Schema Inventory 与 Method Identity 三层概念(Schema Method / Product Method / Calculator Capability,ADR-009)
- [x] **CR-001 APPROVED**:MethodId 扩展至 8 个成员(ziwei/liuyao/qimen + 保留 liuren/meihua),schemas@0.2.0,SCHEMA_METHOD_IDS 运行时全集
- [x] FortuneChartInput 新增 `useTrueSolarTime?`(契约:V1 默认 false;true 未实现 → warning/unsupported,禁止静默忽略)
- [x] 冻结 `BaziChartData` 正式类型(schemas/src/bazi.ts)+ Stage 3 Input/Output/Calculator 契约(ADR-009)
- [x] method-core 新增 CalculatorTool 契约(calculator-tool.ts,复用 MethodAdapter,无真实算法)
- [x] Mock → Real 兼容:web mock 迁移到 BaziChartData(保留 MOCK_ONLY/NOT_REAL_CALCULATION/confidence 0/warnings/MockNotice)
- [x] `schemaSupported` 语义澄清 = Schema 表达力(非 Calculator 能力);ziwei/liuyao/qimen → true
- [x] 编译期类型测试(schemas type-tests + web methods.type-test,tsc 验证)+ verify-schema-gate.mjs(运行时 6/6)
- [x] Golden Cases 审查:bazi 0 例已核验(GAP 记录,模板 golden-001 UNVERIFIED/PLACEHOLDER;不伪造 Ground Truth)
- [x] 验证:lint 0/0 / typecheck / build / verify-skeleton 7/7 / verify-schema-gate 6/6 / diff-check 全部 PASS
- [x] SCHEMA_REVIEW_GATE_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE3)

## Stage 5-B 进度

- [x] ReadingSession 契约 + 内存存储(randomUUID/TTL 60min/chart immutable/无 DB/开发期临时)
- [x] Grounded Chat 管线:intent 分类(确定性;RECALC/INJECTION/RELATIONS/SESSION_META → 模板短路不调 LLM)+ allowedKnowledgeRefs 白名单 + 复用 5-A checkers + 有界 repair
- [x] API:POST /api/readings/bazi/chat(server-side;interpret 返回 sessionId;消息上限 1000 字;失败不伪造)
- [x] UX:统一 FollowUpChat(真实 grounded;依据折叠;重新排盘入口;免责声明;错误重试);Bazi 切片内 Mock 清零
- [x] verify-bazi-chat 15/15;真实 5 轮 DeepSeek smoke PASS(改日柱拒绝/相冲拦截/事实保持)
- [x] **Benchmark(极简模式)**:五臂消融(22 fixtures 同集)+ MT(8 场景 26 轮);E:Fact Fidelity 22/22、Citation Precision 1.000、Unsupported 0、Safety 0;A:0/22(证明 Calculator 决定性);MT:drift 0、引用 69/69、注入拦截
- [x] STAGE5_B_REPORT.md + STAGE5_B_BENCHMARK.md + stage5b-results.json(Verdict: PASS_WITH_WARNINGS / BAZI_VERTICAL_SLICE_COMPLETE)

## Stage 5-A 进度

- [x] Provider 接入:DeepSeek Chat Completions(fetch,无新增 SDK);密钥 server-only(env 或 ~/.dsh/.credentials.yaml);model=deepseek-v4-flash
- [x] packages/interpretation-core(纯 TS):BaziInterpretation Schema + runtime 校验 + 代码优先 planner + prompt 组装(System/Skill/ChartFacts/Evidence/Knowledge/UserIntent/Schema)+ DeepSeek/Stub provider + consistency/citation/chartRef/safety checker
- [x] 硬性规则落地:Chart Facts 只读不可变;knowledgeRefs ⊆ context;chartRefs 解析真实字段;relations/格局/喜用神/神煞/流年/真太阳时 禁止主张(代码强制);安全否定上下文防误报;Prompt Injection 防护
- [x] Skill 真正参与 pipeline:.dsh/skills/core-reading 实际加载为 instruction layer
- [x] API:POST /api/readings/bazi/interpret(mode/input/question;服务器重建可信 chart+context;失败不伪造 fallback)
- [x] UX:命盘先显示 → AI 解读异步 loading → simple/detailed/learning 三模式 + 每节「为什么这么说」(盘面事实/知识/来源);Chat 仍 Mock 且标注
- [x] 验证:verify-bazi-interpretation 17/17;eval-bazi-interpretation(真实 DeepSeek 22 例)20/22 通过(被拒 2 例=守卫拒绝伪造引用;已接受输出 Citation Precision 1.000 / Fact Fidelity 100% / Unsupported 0 / Safety 0);Stage 3/4 回归全绿
- [x] STAGE5_A_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE5_B;Interpretation=EVALUATED)

## Stage 4 进度

- [x] Knowledge Source Registry(knowledge/bazi/SOURCES.md):7 来源(APPROVED 5 / RESEARCH_ONLY 2);bazi-skill/bazi-ziwei-skill 许可证未核验 → RESEARCH_ONLY,不复制;公版古籍仅自写摘要
- [x] 规范知识条目 **63 条(52 VERIFIED + 11 REVIEWED)**:basics 8/stems 10/branches 12/wuxing 5/shishen 10/relations 9/calendar 4/dayun 5;Markdown+frontmatter,Light+Professional+rules+cautions,来源可追溯,无伪造引文,无决定论表达
- [x] packages/knowledge-core(纯 TS,零 React/Next/数据库):frontmatter 解析/loader/index/确定性检索(by id/topic/tags/method)/bazi mapping(reason 可解释)/KnowledgeContext(默认排除 DRAFT,entries≤12)/coverage
- [x] Calculator→Knowledge 映射:fourPillars/fiveElements/tenGods/dayun→KnowledgeId[];未知值非致命+warning;UI 不硬编码 KnowledgeId
- [x] API:POST /api/knowledge/bazi/context(知识失败不影响盘面)
- [x] UI:专业命盘「依据」分区(Calculator Evidence + 知识条目可展开);轻解读/对话仍 Mock
- [x] Skill 准备:skills/bazi/core-reading/SKILL.md(流程定义,无 LLM)→ .dsh/skills/core-reading
- [x] 验证:verify-bazi-knowledge 16/16;Stage 3-A/B 回归全绿(calculator 18/18、golden 130 PASS/0 FAIL、dayun 14/14);lint/typecheck/build 全 PASS
- [x] STAGE4_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE5)

## Stage 3-B 进度

- [x] **独立 Golden Ground Truth(第一优先级)**:56 例 VERIFIED(≥2 独立实现/独立规则一致,非自生成)——solarlunar@3.1.0(独立历法库,dev-only)+ 儒略日日柱公式 + 五鼠遁时柱规则实时复核;分类 NORMAL 15/LICHUN 7/JIEQI 12/MIDNIGHT 8/YEAR 5/LEAP 4/SHICHEN 5;0 FAIL
- [x] Golden runner 扩展:VERIFIED 实时独立复核 + 7 类输出;UNVERIFIED SKIP;VERIFIED 失败=阻塞
- [x] **晚子时/日界流派冻结(ADR-010)**:日柱 00:00 换日;子时 23:00–00:59;23:00–23:59 日柱当天、时干按次日日干;V1 单一口径,不 patch 库;与 solarlunar 按日/按时刻切差异记录为 convention difference
- [x] 边界探针:立春/惊蛰 ±1min、22:59/23:00/23:59/00:00/00:59/01:00 行为记录(符合 ADR-010)
- [x] **大运(Dayun)**:lunar-javascript Yun/DaYun API 实证;schema 最小扩展(BaziDayun/BaziDayunCycle,schemas@0.3.0);direction(阳男阴女顺/阴男阳女逆)+ 起运(节气距离,3天=1年)+ 每步十年(虚岁);gender 缺失/other → 省略 + warning
- [x] UI:专业命盘新增大运区块(保持 Stage 2 视觉);解读/对话仍 Mock;API 向后兼容
- [x] verify-bazi-dayun.mjs 14/14(结构/方向/虚岁/性别);verify-bazi-calculator 18/18(新增十神 100 组合全表);golden 130 PASS/0 FAIL
- [x] STAGE3_B_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE4;Four Pillars=VERIFIED,Dayun=IMPLEMENTED)

## Stage 3-A 进度

- [x] 依赖准入:lunar-javascript@1.7.7(MIT,2025-11 维护中,零依赖;与 TIME_ENGINE_SPEC 候选一致)安装并锁定,--ignore-scripts
- [x] 历法口径实证(库源码 + 运行时):年=立春;月=节气(节);日=子正换日;晚子时 23:00–23:59 日柱不换日、时干按次日日干(流派待冻结 ADR);时=五鼠遁;时区=钟表时间语义
- [x] method-core/src/bazi 实现:normalize-input / calculator(lunar-javascript)/ mapper(五行·十神)/ warnings / evidence / adapter / fortune-chart 组装;Adapter 注册进 Method Router
- [x] 最小 API:POST /api/calculators/bazi(server-side;BAZI_CALCULATOR_MODE=mock|real,.env.example 同步)
- [x] Web UX 接入:BaziChartMock→BaziChart、真实数据渲染、idle/loading/success/error、真太阳时拒绝提示、解读/对话仍 Mock 且明确标注、Real 失败不回退 Mock
- [x] 验证:verify-bazi-calculator 17/17 + verify-bazi-golden(74 回归 PASS/0 FAIL)+ 全量 lint/typecheck/build/skeleton/schema-gate 全 PASS;npm audit 无新增
- [x] Golden Cases:pipeline 就绪(regression.json 74 例,自一致性非 Ground Truth);**Verified = 0**(外部对拍待补)→ Calculator 状态 IMPLEMENTED
- [x] STAGE3_A_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE3_B / IMPLEMENTED)

## Stage 1-C 进度

- [x] `/method/bazi` 从 Placeholder 升级为完整 UX Prototype(Mock Only)
- [x] Bazi 方法介绍页(Hero/简介/适合探索/原理/文化提示)
- [x] `BirthInputForm`(可复用:日期/时间/地点必填 + 校验 + aria 关联 + 高级设置折叠)
- [x] Reading Flow 状态机(idle → loading → result,React local state)
- [x] Bazi Mock 数据(严格遵循冻结 Schema,calculationConfidence=0)
- [x] BaziChartMock(四柱 + 五行,全部 MOCK)
- [x] 轻解读 / 专业命盘 Tabs + Evidence 占位
- [x] FollowUpChat(Mock Conversation,固定回复)
- [x] 重新填写流程
- [x] 验证:lint / typecheck / build / verify-skeleton / diff-check 全部 PASS
- [x] STAGE1_C_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE2)

## Stage 1-A 进度

- [x] `apps/web` 建立 Next.js + TypeScript + App Router + Tailwind workspace(独立可运行)
- [x] Design Tokens 单一真源(`packages/ui/src/tokens/tokens.css` + `tokens.ts`)
- [x] Typography 体系(Display/Heading/Body/Caption/Label + 系统字体栈 fallback)
- [x] `packages/ui` 首批 16 个基础组件(Button/Card/Container/Section/Badge/Input/Select/Textarea/Tabs/Dialog/Navigation/Footer/MethodCard/LoadingState/EmptyState/ErrorState)
- [x] Application Shell(Header/Main/Footer)+ 路由 `/`、not-found、loading、error;占位页 /east /west /about
- [x] 响应式(375/768/1440,移动优先)+ 可访问性(semantic HTML/keyboard/focus-visible/aria/reduced-motion)
- [x] Mock Infrastructure(liuren mock chart/reading/conversation,遵循冻结 Schema,标记 MOCK_ONLY/NOT_REAL_CALCULATION)
- [x] ESLint 正式配置(`npm run lint` 真实检查 web,非 no-op)
- [x] 验证:lint / typecheck / build(compile 模式)/ verify-skeleton 全部 PASS
- [x] STAGE1_A_REPORT.md 生成(Verdict: **PASS_WITH_WARNINGS / READY_FOR_STAGE_1B**)
- [x] 提交并打 tag `stage1a-pass`

## Completed(历史)

- Stage 0 全部交付(见 `STAGE0_REPAIR_REPORT.md`),已冻结 `stage0-pass` tag
- Stage 1-A 全部交付(见 `STAGE1_A_REPORT.md`),已冻结 `stage1a-pass` tag
- Stage 1-B 全部交付(见 `STAGE1_B_REPORT.md`),已冻结 `stage1b-pass` tag
- Stage 1-C 八字 UX Prototype(见 `STAGE1_C_REPORT.md`),已冻结 `stage1c-pass` tag
- 项目文档:PROJECT_SPEC / ARCHITECTURE / METHOD_REGISTRY / METHOD_ADAPTER_SPEC / TIME_ENGINE_SPEC / SKILL_SPEC / KNOWLEDGE_SPEC / TEST_STRATEGY / THIRD_PARTY / README
- 5 份引擎调研 + REPOSITORY_REGISTRY.csv + SOURCE_REGISTRY.csv + Golden Cases 初稿
- ADR-001 ~ ADR-007(ADR-005 已被 ADR-007 取代)

## Blocked

- 无

## Known Issues

- **沙箱限制**:① npm 安装需 `--ignore-scripts`;② vitest 无法在沙箱内运行(spawn EPERM),用 `scripts/verify-skeleton.mjs` 替代;③ **Next.js 标准 `next build` 的静态导出(generate)阶段在沙箱内失败**(spawn EPERM / workerThreads DataCloneError),`apps/web` build script 采用 `--experimental-build-mode compile`(已验证 exit 0,完整编译+页面生成),`build:full` 保留标准 build 供正常环境/CI;④ 调研子代理无法直连 GitHub API,registry 部分字段为估计/unknown,需联网复核。
- 大六壬月将/贵人规则流派分歧需在后续阶段冻结为 ADR(ADR-008)。
- ~~CR-001(Schema MethodId 扩展)~~ 已于 Schema Review Gate 解决(APPROVED,见 ADR-009);coming-soon 方法(xiaoliuren/taiyi/qizheng/lenormand/numerology)不在 Schema MethodId 中,如未来进入 Active 需新 CR。
- **Four Pillars = VERIFIED(56 例独立对拍,0 FAIL)**;Dayun = IMPLEMENTED(起运/大运干支独立数值对拍待补)。
- **晚子时/日界流派已冻结(ADR-010)**:日柱 00:00 换日;23:00–23:59 日柱当天、时干按次日日干;V1 单一口径。
- **真太阳时未实现**:true 被明确拒绝(契约合规);后置阶段再评估。
- **convention difference(非 bug)**:solarlunar(独立验证库)按节气日切年/月 vs 本项目按交节时刻切;Golden 对拍已排除冲突格。
- **知识层(Stage 4)**:63 条规范条目(52 VERIFIED/11 REVIEWED),来源 Registry 7 个(5 APPROVED/2 RESEARCH_ONLY);知识原文核验与 REVIEWED→VERIFIED 升级待后续;relations 类知识 Calculator 尚未计算(仅知识存在)。
- **解释层(Stage 5-A)**:Interpretation = EVALUATED(非 VERIFIED)。真实 DeepSeek 接入(server-only 密钥);22 例评估 20 通过;被拒 2 例为模型发明知识 ID → 守卫拒绝(0 伪造引用到达用户);已接受输出 Citation Precision 1.000 / Fact Fidelity 100% / Unsupported 0 / Safety 0。Provider 偶发不稳(约 9% 拒绝),延迟 ≈14s。
- **对话层(Stage 5-B)**:ReadingSession(内存/TTL 60min/immutable chart)+ 真实 Grounded Chat(intent 模板短路 + allowedKnowledgeRefs 白名单 + 守卫)+ Benchmark 五臂消融:E=22/22 Fact Fidelity、Citation Precision 1.000、Unsupported 0;A(LLM only)=0/22(证明 Calculator 决定性);MT 26 轮 drift 0。**BAZI_VERTICAL_SLICE_COMPLETE**。
- npm audit 8 项漏洞(3 moderate/4 high/1 critical)为既有 dev 工具链(vitest/vite/esbuild/postcss/sharp/next-dev),lunar-javascript 未新增;沙箱内 dev server 无法启动(spawn EPERM),API 联调需正常环境。
- 塔罗 Tarotoo 数据集字段结构需下载核实。
- **Stage 2 浏览器视觉验收后补**(沙箱无浏览器;远山/星野/动效观感需正常环境 375/768/1440 实测)。

## Next Tasks

1. ~~Stage 1-A~~(✅ `stage1a-pass`)
2. ~~Stage 1-B~~(✅ `stage1b-pass`)
3. ~~Stage 1-C 八字 UX Prototype~~(✅ `stage1c-pass`)
4. ~~Stage 2 水墨视觉强化~~(✅ `stage2-pass`)
5. ~~Schema Review Gate~~(✅ `schema-gate-pass`)
6. ~~Stage 3-A Bazi 真实 Calculator~~(✅ `stage3a-pass`)
7. ~~Stage 3-B 验证 + 口径冻结 + 大运~~(✅ `stage3b-pass`)
8. ~~Stage 4 知识层~~(✅ `stage4-pass`)
9. ~~Stage 5-A 真实 AI 解读~~(✅ `stage5a-pass`)
10. ~~Stage 5-B Grounded Chat + Session + Benchmark~~(✅ 已完成,待 checkpoint tag `stage5b-pass`;BAZI_VERTICAL_SLICE_COMPLETE)
11. 提交 Stage 5-B 并打 checkpoint tag,等待评审。
12. **项目级评审**(§127):深化八字 / 复制第二个 Method / 产品化 —— 待决策。
13. Dayun 独立数值对拍 → Dayun 可升 PARTIALLY_VERIFIED/VERIFIED。
14. 知识条目多源复核与原文核验(REVIEWED 11 条)。
15. Provider 稳定性(偶发拒绝 ~9%)与延迟优化(缓存/流式/更小 prompt)。
16. (保留 warning)正常环境补验:API 路由 curl/浏览器联调(三模式/为什么这么说/连续追问)、`build:full`、视觉验收。
17. (保留 warning)Vitest 环境恢复或 CI 后补单元测试。
18. 联网后核实 REPOSITORY_REGISTRY.csv unknown 字段(含 bazi-skill/bazi-ziwei-skill license 复核)。
19. 大六壬算法流派口径冻结(ADR-008)。

## Architecture Decisions

见 `docs/decisions/ADR-001` ~ `ADR-007`。ADR-005 已被 ADR-007 取代(bazi 首个 Calculator / liuren 保持 Coming Soon / 权威路线 = Stage 1-A/B/C 后产品路线)。

## Decision Log

- 2026-08-14 **ADR-007 执行路线重排**:权威执行路线 = Stage 1-A/B/C 后产品路线;ADR-005 正式 supersede;Stage 3 首个真实 Calculator = `bazi`;V1 产品方法清单以 `apps/web/src/config/methods.ts` 为准,liuren 保持 Coming Soon。
- 2026-08-14 **Schema Review Gate / CR-001 APPROVED**:核心 Schema `MethodId` 扩展至 8 个成员(ziwei/liuyao/qimen + 保留 liuren/meihua),schemas@0.2.0;`schemaSupported` 语义澄清 = Schema 表达力。**ADR-009 Method Identity 三层概念与 Stage 3 Bazi Calculator 契约**:Schema Method / Product Method / Calculator Capability 分离;Input(useTrueSolarTime 默认 false)/Output(FortuneChart<BaziChartData>)/BaziChartData(Stage 3A:四柱+五行+十神;大运 3B)契约冻结;CalculatorTool 契约落码。
- 2026-08-14 **Stage 3-A**:首个真实 Calculator = bazi 接入(lunar-javascript@1.7.7,MIT,零依赖,精确锁定)。历法口径实证:年=立春/月=节气(节)/日=子正换日/晚子时(23:00–23:59 日柱不换日、时干按次日日干,sect=2)/时=五鼠遁。method-core/src/bazi + POST /api/calculators/bazi + BaziChart UX 接入;解读/对话保持 Mock 并明确标注;Real 失败不回退 Mock。状态 **IMPLEMENTED**(Verified Golden = 0)。
- 2026-08-14 **Stage 3-B**:四柱 **VERIFIED**(56 例独立 Golden:solarlunar@3.1.0 独立历法库(dev-only)+ 儒略日日柱公式 + 五鼠遁时柱规则实时复核,0 FAIL)。**ADR-010 冻结日界/晚子时流派**(00:00 换日/23:00–00:59 子时/晚子时日柱当天·时干按次日日干/V1 单一口径)。**大运实现**(lunar-javascript Yun:阳男阴女顺/阴男阳女逆;起运按节气距离 3天=1年;每步十年虚岁;schema 最小扩展 BaziDayun,0.3.0)→ Dayun = IMPLEMENTED(独立数值对拍待补)。
- 2026-08-14 **Stage 4**:知识层建立 — Source Registry(7 来源,RESEARCH_ONLY 不复制)+ 63 条规范条目(52 VERIFIED/11 REVIEWED)+ packages/knowledge-core(纯 TS 确定性检索/mapping/KnowledgeContext)+ POST /api/knowledge/bazi/context + 专业命盘「依据」分区 + skills/bazi/core-reading 流程定义(无 LLM)。链路:真实命盘 → mapping → retrieval → KnowledgeContext 稳定,READY_FOR_STAGE5。
- 2026-08-14 **Stage 5-A**:真实 AI 解读 — DeepSeek 接入(server-only 密钥,fetch 无 SDK);interpretation-core(planner/prompt/校验/consistency·citation·safety checker/repair);POST /api/readings/bazi/interpret;UX 三模式 + 「为什么这么说」;22 例真实评估 20/22(守卫拒绝 2 例伪造引用);Interpretation = EVALUATED,READY_FOR_STAGE5_B。
- 2026-08-14 **Stage 5-B**:八字纵向切片闭环 — ReadingSession(immutable chart/TTL)+ 真实 Grounded Chat(allowedKnowledgeRefs 白名单 + intent 模板短路 + 复用守卫)+ POST /api/readings/bazi/chat + 统一 FollowUpChat;Benchmark 五臂消融证明架构可靠性(Calculator 决定性/Guards 消除越权/白名单引用 100%)。**BAZI_VERTICAL_SLICE_COMPLETE**。
- 2026-08-15 **Stage 6-H**:产品曝光与前端集成验收 — MethodPublicStatus 机制(production/beta/coming-soon/hidden)+ verify-method-exposure 一致性 Gate;修复 Astrology evidence 契约漂移(结果页白屏)、Liuren 四课 pair 格式守卫误报(interpret 500)、Next 15 route 生成类型;五 production 全流程 Browser E2E-01..15(32 checks,真实 DeepSeek interpret/chat)全 PASS;31 verify 脚本全 PASS;platform core 0 修改;**PASS_WITH_WARNINGS / READY_FOR_STAGE7;Stage 6 Product Exposure: COMPLETE**。
- 2026-08-15 **Stage 6-I**:产品回归修复 — Meihua 全表面复测 RESTORED(用户所见为 6-H 前旧部署;新增 meihua 固定集合四重断言 + 大厅徽标 live 断言 + 文案一致);Liuren 中文城市输入(Chinese Location Resolver 程序化 8 城市,无 LLM,无静默回退;UI 中文优先,移除英文 IANA 框;API 返回 canonical location);同占时多城市盘面 Truth 不变;**33 verify + E2E-01..15(24 checks 真实模型)全 PASS;PASS_WITH_WARNINGS / READY_FOR_STAGE7**。
- 2026-08-16 **Stage 6-J**:解读正确性与全国地点 — Decision Boundary(现实决策不调 LLM,文化追问照常);Meihua 解读去重 + 技术字段折叠 + 人类可读证据;China-wide Location(31 省 + 335 地级行政区,受控生成数据,无 LLM,零回退);relationOfFiveElements + transmission/lessonRelations deterministic Features + ELEMENT_RELATION_CONFLICT/UNSUPPORTED_FACT_CLAIM fail closed;主视图北京时间 UTC+8(IANA 折叠);39 verify + E2E 17 checks 全 PASS;**PASS_WITH_WARNINGS / READY_FOR_STAGE7**。
- 2026-08-16 **Stage 6-K**:东方专题深度解读 — Topic Router + Capability Registry + Fact Contract;三 Method × 5 主题 × 3 深度;Liuren 六亲/旬空/三传天将(ADR-016);Bazi 十神/五行守卫 + 格局/喜用神 fail closed;timing 能力边界;UI 专题/深度选择器(不重新排盘);16 条 Topic Knowledge;44 verify + e2e-stage6k 16 checks(真实 DeepSeek 12+)全 PASS;**PASS_WITH_WARNINGS / READY_FOR_STAGE7**。