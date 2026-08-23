# CHANGELOG

## 2026-08-23 — Stage 8-G: Content, SEO & Launch QA(内容/SEO/上线质检)

- 内容:学习中心升级 —— /learn 学习中心 + 5 方法学习中心(/learn/bazi..tarot)+ 256 条概念页(/learn/<method>/<entry>,数据驱动来自仓库已审校 knowledge 条目,只渲染 Summary/Cautions/tags,不渲染 Rules)+ /learn/glossary 术语表;content ≠ tool 边界;不足标 CONTENT_REQUIRED;ADR-038;
- SEO:metadataBase(APP_URL)+ 每公开页 canonical alternates;sitemap 仅公开页(含概念页,不含 coming-soon/冻结/私有);robots disallow /account /admin /api /share /pricing;X-Robots-Tag 默认 noindex + 显式 index 白名单(/,/east,/west,/about,/learn*,/method/*,/privacy,/terms);share 页 meta+头双重 NOINDEX;ADR-039/042;
- 结构化数据/OG:根布局 WebSite JSON-LD(安全序列化);OG title/description/type 全公开页;og:image 延迟(文档标注);无 FAQPage(页面无真实 FAQ,不造假 schema);
- 双语:zh 单语正式(metadata locale zh_CN);en locale 路由与 hreflang DEFERRED(不假实现);ADR-040;
- 隐私/法律:/privacy 技术性隐私说明(收集什么/用途/分享/删除/当前不做什么)+ /terms 信息性条款(服务性质/使用规范/版权/免费阶段/免责),均 LEGAL_REVIEW_RECOMMENDED;Footer 接入;
- Analytics 漏斗(§72):landing_view/method_selected(服务端)、form_submitted+reading_completed(owner)、interpretation_success×5、chat_followup×5、evidence_opened(EvidencePanel 客户端,method 属性,会话内一次)、favorite/share/feedback(既有);隐私 payload(事件+方法,reading 事件不带身份);非阻塞;
- Free Beta: PUBLIC_BETA_ENABLED 显式开关(beta.ts,绝不靠 NODE_ENV);支付独立冻结(PAYMENT_ENABLED=false,基础设施与 admin 运营保留);beta quota=plans 表 FREE 计划(DB 配置);.env.example 清理为真实使用变量;ADR-041;
- 安全 QA:私有索引保护(meta+头+robots 三层)、分享页 XSS 转义实测、死链 0、JSON-LD 无用户数据、secret scan;
- 验证:verify-stage8g **PASS 21/FAIL 0**(18 公开路由/256 概念页抽样/6 漏斗事件实测/XSS/死链/支付冻结/嵌套 verify-stage8f 34/0);全量回归见收尾提交;
- docs/stage8g/*(15)+ ADR-038/039/040/041/042;.env.example 增 PUBLIC_BETA_ENABLED;

## 2026-08-22 — Stage 8-F: Website Experience & Product Polish(网站体验打磨)

- UX Audit:docs/stage8f/STAGE8F_UX_AUDIT.md(17 路由 × 桌面/移动;P0 仅 1 项:历史「打开」丢失已保存 AI 解读 → 5 方法页全部修复,历史重开不再重新生成/不烧额度);
- Design System:硬编码色清零(AstrologyWheel SVG → CSS 变量 token;分享页/审核按钮 → token 同值);Button 圆角统一 rounded-lg;零新依赖(package.json 未动);ADR-034;
- 导航与首页:Header 增「文化」入口;首页动态方法计数 + 文化学习 3 卡 + 克制免责;未知方法 slug 真 404(dynamicParams=false + generateStaticParams);
- 方法发现:MethodGrid 卡片增「需要:/结果包含:」(methods.ts inputLabel/resultContains);coming-soon aria-disabled 不可误触;
- 5 方法页统一体验(仅展示层,API/计量语义零变化):TimeZoneSelect(常见时区+高级)、GenerationSteps 阶段加载(无假百分比)、阅读模式 简洁/标准(深度)/学习(切换不重排盘,重生成走 8-C 计量)、EvidencePanel(Fact/Evidence/Interpretation 三层,人类可读依据)、SuggestedQuestions(点击只填充不发送)、interpLoading 防双击、chat 错误保留重试 + aria-live;塔罗 CSS 牌面卡(零图片);ADR-035;
- 结果体验:历史重开恢复解读;证据面板/建议追问/失败兜底文案;反馈入口保持;
- 用户中心:/account 改 SSR「我的探索空间」(最近探索/免费额度/收藏计数);ReadingList 空态 EmptyState;孤儿页 usage 从账户中心可达;
- 支付冻结(ADR-036):PAYMENT_ENABLED=false;普通用户无购买 CTA;/pricing 与 /account/billing 显示「购买功能暂未开放」;结账 API 明确 PAYMENT_DISABLED;支付/订单/退款/会员/对账/admin 运营全部保留,授权 403 基线不变;
- 文化学习:/learn 数据驱动索引(服务端扫描 knowledge 条目,仅 reviewed/verified,零编造;缺失方向 CONTENT_REQUIRED);
- Admin:分区快速导航(§96);支付状态区 TEST MODE 标注保持;ADR-037;
- 移动/无障碍/性能:无 ≥1000px 固定宽度(扫描 0);prefers-reduced-motion 保持;表单 label/aria-live/role=alert 补齐;分享页品牌对齐 + 返回链接;server-first 保持;无重复 AI 调用实测(重复 GET/历史重开 usage 计数不变);
- 验证:verify-stage8f **PASS 34/FAIL 0**(E2E Flow A-E;真实 DeepSeek interpret+chat 各 1 次);全量回归/门禁见收尾提交;
- docs/stage8f/*(10)+ ADR-034/035/036/037;

## 2026-08-22 — Stage 8-E: Payment Operations Layer(支付运营层)

- Recovery:PaymentRecoveryService(recoverOrder Case A-G / recoverStaleOrders);provider 查询强制超时(PAYMENT_PROVIDER_TIMEOUT_MS);不可用≠失败(§28);每次尝试落 payment_recovery_attempts;
- Refund:状态机 REFUND_REQUESTED→REFUND_PENDING→REFUNDED/REFUND_FAILED/MANUAL_REVIEW;部分退款(每订单多行,订单行锁+事务内 SUM 强制 sum<=captured);recoverRefund 崩溃恢复(补偿恰一次);幂等(idempotency_key + provider_refund_id 唯一);
- Membership:用户级 pg_advisory_xact_lock 串行化延期;惰性过期(不依赖 cron);UNIQUE(source_order_id) 防重放;role≠plan;
- Reconciliation:18 项检查(R1-R18);dry-run 默认;分类 AUTO_RECOVERABLE/MANUAL_REVIEW_REQUIRED/INFORMATIONAL;--repair 只走 POST /api/admin/payments/recovery(需 admin 会话);
- Manual Review:manual_reviews 表 + 队列/详情/action API + /admin/payments/review UI;六动作(REFRESH_PROVIDER_STATUS/RETRY_FULFILLMENT/RETRY_REFUND_STATUS/ISSUE_REFUND/MARK_REVIEWED/ESCALATE)全走 domain service;禁 set-credits/set-balance/set-ends-at/raw-DB-fulfill;
- Observability:payment_metrics(DB 持久 counter/gauge/ms_sum/ms_count,无 Prometheus)+ admin overview/支付运营面板 + 告警规则文档化(投递未实现);
- Security:webhook 加固(大小 65536/content-type/软观测/未预期事件拒绝)+ DB 限流(payment_rate_limits)+ 日志脱敏(log-redaction)+ correlation_id 贯穿 + payment_operation_audit + PAYMENT_TEST_HARNESS 门禁 + secret scan;
- 数据库:004_payment_operations.sql(增量列 + 5 新表 + 幂等唯一索引);备份/恢复含 8-E 表(verify 检查 29:10 表双侧 hash);
- 验证:verify-stage8e PASS 44/FAIL 0(+T1-T7 真实 PG 并发/故障注入实测);50 脚本全量回归 FAILED_COUNT 0;lint/typecheck/build/diff-check/secret scan 全 PASS;Provider Sandbox BLOCKED_BY_EXTERNAL_CREDENTIAL / Provider Live NOT_RUN / Redis+调度器 BLOCKED_BY_ENVIRONMENT / 退款政策+SKU 定价 POLICY_CONTENT_REQUIRED(如实,不伪造);
- ADR-031/032/033;docs/stage8e/*(17);.env.example 支付运营变量;
- 边界:Calculator/Knowledge/Skill 零修改;无真钱支付执行;无新 Method;
- Next stage:Stage 8-F(需下一条明确指令;不自动开始)。

## 2026-08-22 — Stage 8-D: Real Payments & Membership Purchase(真实支付与会员购买架构)

- Provider:Alipay Primary(ADR-029;目标市场匹配;Stripe/WeChat 为 interface 预留);RSA2 异步通知验签(官方规范)+ 网关接口位;
- Catalog:SKU 目录(CREDIT_SMALL/MEDIUM + MEMBER_30D/90D,整数分,版本化快照);服务端定价,客户端只提交 SKU(伪造价格实测忽略);
- Orders:状态机(CREATED→PENDING→PAID→FULFILLING→FULFILLED/终态)+ UNIQUE(idempotency, providerPaymentId);无 paid 布尔;
- Webhook:POST /api/payments/webhook/alipay(原始 body 验签→事件入账→校验矩阵[订单/金额/币种/商户/支付 ID]→原子履约);验签失败零履约+审计;
- 幂等三层:providerEventId UNIQUE + providerPaymentId UNIQUE + Ledger GRANT idempotency_key='payment:'+orderId;100 串行+100 并发重放=1 GRANT(实测);
- Fulfillment:单事务;CREDIT_PACK→8-C Ledger GRANT(不建第二本账);MEMBERSHIP→会员激活(UNIQUE source_order_id);
- Membership:固定期;延期=max(now, 现有 ends_at)+N 天(30d+30d 实测);过期惰性回落 FREE(不依赖定时任务);role ≠ plan;
- Refund:admin-only(403 实测);Provider 退款(凭证缺失如实 BLOCKED)+经济补偿(REFUND 条目,旧 GRANT 不修改);余额不足→MANUAL_REVIEW(无负余额实测);
- Reconciliation:reconcile-payments.mjs(dry-run;9 项检查;实测 0 问题);provider query 流程文档化;
- UI:/pricing、/account/billing、/admin 支付概览(沙箱 TEST MODE 标注;无虚假 Revenue);
- 安全:伪造签名/金额不符/假 success 页/IDOR/客户端操纵 全部实测拒绝;密钥仅服务端(PEM 文件支持);秘密扫描 0;
- 验证:verify-stage8d PASS 20/FAIL 0(真实 PG + 真实 RSA2 单测;真实网关 BLOCKED_BY_EXTERNAL_CREDENTIAL);备份/恢复含 19 表 + 支付/经济 hash 两库一致;全量回归+门禁 PASS;
- ADR-029(Primary Provider)/ADR-030(支付数据保留);docs/stage8d/*(13);.env.example 支付变量;
- Calculator/Knowledge/Skill:unchanged;无真钱支付执行;无新 Method;
- Warnings:真实 Provider 调用 BLOCKED_BY_EXTERNAL_CREDENTIAL(需商户凭证);Redis 继承 8-B BLOCKED;SKU 定价为可配置占位;法律退款政策 POLICY_CONTENT_REQUIRED;
- Next stage:Stage 8-E(需下一条明确指令;不自动开始)。

## 2026-08-22 — Stage 8-C: Commercialization & Usage Economy(商业化与使用经济)

- Plan & Entitlement:plans/user_plans;注册默认 FREE;role ≠ plan(ADMIN 不自动无限);集中 EntitlementService;
- Free Quota:UTC 自然日周期;先免费额度后 Credits;失败释放不吞额度;匿名=FREE 限免、无钱包;
- Credit Wallet:整数 credits;credit_accounts(投影)+ credit_ledger(经济真相,DB trigger 禁 UPDATE/DELETE,补偿条目);
- Usage Protocol:RESERVED→CONFIRMED/RELEASED/FAILED 状态机;(user_id,idempotency_key) UNIQUE;FOR UPDATE 并发;20 并发实测恰好 5 成功/无负余额;幂等重放不二次扣费;AI 失败 RELEASED+REFUND 余额复原(无-key 故障服务器实测);
- Metering:interpret(READING_STANDARD)+chat(CHAT_FOLLOWUP)计量;create/history/favorite/share 零成本;Idempotency-Key header;
- Cost Accounting:model_cost_versions(CONFIG_REQUIRED 不猜价);真实 DeepSeek token 透传(计量边界 additive:provider/method-registry/5×interpretation/5×chat/5×runtime/lifecycle);cost_status ACTUAL/UNKNOWN/USAGE_METADATA_UNAVAILABLE;
- Admin:商业总览/用户经济查询/审计授信(理由必填+actor);/admin 扩展;普通用户/匿名授信 403/4xx 实测;
- User:/account/usage 页 + usage/ledger API;明确「平台内部额度,暂不支持真钱充值」;
- 对账:reconcile-usage.mjs(dry-run 默认;stale RESERVED 回收;余额=ledger 投影校验);实测 0 问题;
- 数据库:002_commercial.sql(7 表+约束+索引+不可变 trigger)+ 002b seed(生产安全);备份/恢复含经济表,经济 hash 两库一致;
- 验证:verify-stage8c PASS 22/FAIL 0(真实 PG + 真实 HTTP + 真实模型 interpret token 2856/1445);46 脚本全量回归 PASS;lint/typecheck/build/diff-check/秘密扫描 PASS;vitest BLOCKED(沙箱 EPERM,继承);
- ADR-024(Plan/Entitlement)/ADR-025(Ledger)/ADR-026(Usage 协议)/ADR-027(定价版本)/ADR-028(成本核算);docs/stage8c/*(10)+ STAGE8D_PAYMENT_BOUNDARY;
- Calculator/Knowledge/Skill/Fact Contract:unchanged(计量边界 additive 透传除外,§107 文档化);无真实支付/无新 Method/无云账户;
- Warnings:Redis 真实服务验证继承 8-B BLOCKED;模型成本 CONFIG_REQUIRED(未配官方价);test 环境 FREE/MEMBER 额度 ×100(仅测试);
- Next stage:Stage 8-D — Real Payments & Membership Purchase(需下一条明确指令)。

## 2026-08-21 — Stage 8-B: Real Production Services Integration(真实 PostgreSQL + Redis 基础设施)

- PostgreSQL 真实集成:官方 14.23 二进制(initdb/postgres.exe 实跑)+ node-postgres PostgresSqlDriver(冻结 SqlDriver 契约/参数化/Pool/事务);scram-sha-256 口令(28P01 实测);schema 7 表/PK/UNIQUE/CHECK/FK/索引 + 负向 + 级联全部实测;
- Repository/Store 实库语义:PostgresReadingRepository + typed 产品存储;Stage 8-A 缺陷最小修复(delete RETURNING、接口异步化、timestamptz 归一化)+ 回归;
- 真实迁移:817 readings 单事务 0.48s;6 条悬空 feedback 致命回滚(§43)→ operator 独立修复工具 → 通过;幂等重跑;817/817 canonical truth hash;
- 迁移故障实测:DB 不可达/认证/中途回滚/duplicate/无效 FK/malformed 致命/悬空致命/部分状态幂等;
- Redis 适配器(代码就绪):RedisCacheStore(TTL/namespace/version/SHA-256 key)+ RedisRateLimitStore(Lua 原子 INCR+PEXPIRE);15 个限流调用点接线(限制/窗口/身份键不变);真实服务沙箱 BLOCKED_BY_ENVIRONMENT;
- 多实例:两独立进程/连接共享 PG 持久化(hash 一致);两实例(5432/55433);
- 生产接线:instrumentation fail-fast(AUTH_SECRET/KEY/APP_URL/DATABASE_URL/REDIS_URL)+ initInfrastructure;生产禁回退(缺 REDIS_URL 启动失败;死 Redis → 429 fail-closed 实测);
- Health/readiness:真实探测;DB down→503;Redis down→200 degraded(ADR-023 故障策略);
- 备份/恢复:真实 pg_dump 14.9(767KB,sha256 manifest,无凭据)+ pg_restore 往返(7 表行数一致)+ 非空拒绝 + 恢复库 817/817 hash;pg_dump 14.9 拒绝 16.14 的官方版本守门实测;
- 运行时 smoke(生产构建):5 Method create/GET、register/share 200→revoke 真实 404、feedback/history;全部实体直接 SQL 验证持久化于 PostgreSQL;
- 验证:verify-stage8b PASS 13 / BLOCKED_BY_ENVIRONMENT 1 / FAIL 0;Stage 7/8-A/前序全量回归 PASS;lint/typecheck/build/git diff --check/秘密扫描 PASS;vitest BLOCKED(EPERM);
- ADR-021(pg 驱动)/ADR-022(Redis 基础设施)/ADR-023(故障策略);docs/stage8b/*(8 文档);docker-compose.stage8b.yml(pinned);.env.example;
- Calculator/Knowledge/Skill/LLM:unchanged;无新 Method/无支付/无云账户;
- Warnings:Redis 真实服务验证待用户本机执行(verify-stage8b-redis.mjs + docker compose);测试实例 checkpoint_timeout=3600/fsync=off(仅测试);验证栈 PG 14.23;
- Next stage:Stage 8-C(需下一条明确指令)。

## 2026-08-19 — Stage 8-A: Production Infrastructure Hardening(可部署/可迁移/可扩展/可恢复/可审计)

- PostgreSQL:SqlDriver 参数化接口 + 完整 schema(users/sessions/readings/reading_meta/favorites/shares/feedback;UNIQUE/CHECK/FK ON DELETE CASCADE/索引)+ PostgresJsonStore + PostgresReadingRepository(快照不可变);
- 迁移:stage7→PG 脚本(幂等 ON CONFLICT DO NOTHING;dry-run/validate/快照 hash;源 JsonStore 只读;孤儿 meta=跳过警告,favorites/shares 悬空=致命)—— dry-run 对真实数据执行;PG 真实执行 BLOCKED_BY_ENVIRONMENT(§70);
- Repository 抽象验证:FileSystem == InMemory == PG 同语义契约测试;snapshot immutable 实测;
- 分布式限流/缓存:RateLimitStore + CacheStore 接口 + ProcessLocal 实现(生产可换 Redis;版本化 key;禁缓存私有数据);
- Auth 加固:assertProductionEnv + instrumentation.ts 生产 fail-fast(缺 AUTH_SECRET≥16/DEEPSEEK_API_KEY/APP_URL 启动即失败);
- Admin 模型:ADR-020(服务端 role 校验;ADMIN_EMAILS 注册时 bootstrap;变更流程与审计);
- 安全:CSP 改 nonce(middleware 全路由;script-src nonce;style unsafe-inline 文档化)+ x-request-id 全路由;
- Share 语义修复:/share/[token] 改 route handler,撤销/无效/缺失 → 真实 404(不再 200+假 404;不暴露隐私);
- 备份/恢复:manifest 备份 + 恢复(拒绝覆盖非空)+ 往返实测;pg_dump 流程文档化;
- 可观测:/api/health(liveness+readiness+storage)+ 部署文档 + .env.example(DATABASE_URL/REDIS_URL/APP_URL);
- 门禁:verify-stage8a 26/26 + 前序 45/45 全回归(零回归)+ lint/typecheck/build/git diff --check/秘密扫描 PASS;vitest 沙箱 BLOCKED;
- 环境受限如实标注:PG/Redis 真实集成 BLOCKED_BY_ENVIRONMENT(代码/契约/schema/迁移 dry-run 全部真实,绝不虚构 PASS);
- 边界:Calculator/Knowledge/Skill/LLM 零修改;零新依赖;ADR-018/019/020;docs/stage8a/*(11 文档);
- Next stage:Stage 8-B(需下一条明确指令;未做支付/新 Method/云账户)。

## 2026-08-16 — Stage 7: Productization(Auth / Persistence / History / Favorites / Sharing / Feedback / Analytics / Operations)

- Auth:注册/登录/登出/me;scrypt + timingSafeEqual;httpOnly cookie 会话;匿名体验保留;登录获得 History/Favorites/Persistent Records;
- 授权矩阵:Reading GET/DELETE/favorite/share/feedback 全部服务端校验;User A 无法读/删 User B;匿名仅本 anon cookie;Admin=role 服务端校验;
- Persistence:JsonStore(.data/stage7/;零新依赖)+ JSONL 事件;ReadingMeta 索引(不复制 truth);删除级联(favorites/shares/meta);
- History:/account/history + /account/favorites;快照重开(历史结果不重新调用 AI,§44);
- Sharing:/share/[token](32B crypto token,Private by default,revoke 立即失效,不暴露 userId/email/隐私输入);
- Feedback:5 类型 + rating + comment;只作运营输入,不修改生产规则;
- Analytics:trackEvent(fire-and-forget,最小字段);/api/analytics/track;北极星=Completed Meaningful Reading;
- 运维:x-request-id 全链路;结构化错误 JSONL;/admin + /api/admin/overview(服务端 403 保护);login/register/feedback/share 独立限流;
- SEO/PWA:sitemap/robots/OG/manifest+icon;/account /admin noindex;CSP/nosniff/X-Frame-Options 等安全响应头;.env.example;secrets server-only;
- 测试:verify-stage7 29/29 + e2e-stage7 14/14(Flow A-E,真实模型 chat)+ 前序 44 verify 全 PASS;lint/typecheck/build/diff-check PASS;
- ADR-017(零新依赖产品化架构);docs/stage7/*;Warnings:文件存储单实例/进程内限流缓存/CSP inline 妥协/无 service worker;
- Next stage:Stage 8(付费/会员、更多 Method 或 PostgreSQL 迁移 —— 需下一条明确指令)。

## 2026-08-16 — Stage 6-K: Eastern Deep Topic Interpretation(Bazi × Liuren × Meihua)

- Topic Router(综合/学业/事业/财运/感情,中文别名)+ Capability Registry(per-method 子能力)+ Fact Contract(allowed/notAvailable 注入 prompt);
- Bazi:十神 deterministic 审计 + TEN_GOD_CONFLICT/ELEMENT_RELATION_CONFLICT + 格局/喜用神/强弱 fail closed;5 主题契约 + 5 条 Topic Knowledge;
- Liuren:六亲(官鬼/父母/兄弟/妻财/子孙)、三传天将、旬空 deterministic Features(ADR-016)+ LIUQIN_CONFLICT/TRANSMISSION_GENERAL_CONFLICT;应期与八字十神术语 fail closed;
- Meihua:5 主题契约 + Topic Knowledge;Truth 不变;Topic Separation;
- 三种深度:concise(~300-500)/standard(~800-1600)/deep(~1800-3000 字);token 预算按深度;anti-boilerplate;禁止凑字数;
- Decision Boundary 扩展到 Bazi chat;timing 能力边界(什么时候结婚等 → 确定性边界回复,不调 LLM);
- UI:专题选择器 + 深度选择器(三结果页);Topic 切换 same readingId 不重新排盘;topicSections 渲染;follow-up 携带 topic 上下文;
- Guard:fail closed + 有界再生成(1 次,带具体冲突);窗口分隔符修复(、半角逗号跨界);
- 新 Verify ×5(26+20+21+11+14 checks)+ e2e-stage6k 16 checks(真实 DeepSeek 12+ 次);全量 44 verify PASS;lint/typecheck/build/diff-check PASS;
- Platform core:additive 2 行(topic 透传);
- Warnings:格局/喜用神/强弱仍 UNSUPPORTED;Liuren 应期/神煞未实现;Topic Knowledge MVP;deep 模式偶发模型错误由守卫 fail closed + 再生成覆盖;
- Next stage:Stage 7(账户/持久化 DB/多实例限流/分析)或生产部署准备。

## 2026-08-16 — Stage 6-J: Meihua + Liuren Interpretation Correctness & China-wide Location

- Decision Boundary(共享,WP-A):everyday/health/legal-emergency/high-risk-financial 现实决策 → 确定性中文回复(不调用 LLM);cultural 追问照常;接入 Meihua/Liuren chat + interpret policy;
- Meihua 解读去重:summary 2-4 句点题与 detailed 分节职责分离;技术字段折叠(查看技术信息);人类可读证据(为什么这么说?);
- Liuren 全国地点:31 省级 + 335 地级行政区(全部地级市/自治州/地区/盟)+ 2072 别名;seed+generate-china-admin 受控生成;GET /api/locations/china?q= 搜索 + UI 候选列表;主视图「南京市 · 江苏省 · 北京时间 UTC+8」(IANA 折叠);
- Liuren 五行正确性(P0):relationOfFiveElements 唯一函数 + 相生/相克表冻结;transmissionRelations/lessonRelations deterministic Features;ELEMENT_RELATION_CONFLICT 守卫(辰土生寅木 等 fail closed);
- 未计算事实 fail closed(P0):驿马/劫财/印星/十神/六亲/神煞/流年 非否定出现 → error(negation-aware);禁止跨体系偷概念(Bazi 十神);
- 模型输出容错:四课窗口校验 + featureId 子序列匹配;10× 真实 interpret 稳定性 10/10;
- 新增 verify ×6(25+12+18+64+5+14 checks)+ e2e-stage6j 17 checks(真实 DeepSeek);全量 39 verify PASS;lint/typecheck/build/diff-check PASS;platform core 0 修改;
- Warnings:行政区数据离线生成(建议 Stage 7 官方数据 diff)/无区县/无地图/Decision Boundary V1;
- Next stage:Stage 7(账户/持久化 DB/多实例限流/分析)或生产部署准备。

## 2026-08-15 — Stage 6-I: Meihua Restore + Liuren Chinese Location Input Fix

- Meihua:RESTORED(全表面复测 PASS;根因 = 用户所见为 6-H 修复前旧部署的 pre-6-H 漂移状态);
- Meihua 防再漂移:verify-method-exposure 新增「meihua 固定集合」四重显式断言(8→9 checks);大厅徽标 live 断言;首页「五种探索方式」/东方入口文案同步;
- Liuren 中文城市输入(中文优先):新增 Chinese Location Resolver(packages/method-core/src/location,纯程序化,无 LLM,8 城市 registry + 中英文别名);
- Liuren 上海限制移除:旧 UI 只有「时区 (IANA)」英文框 → 城市(选填,中文优先)输入 + placeholder「请输入城市,例如:南京、北京、昆明」;结果页显示起课位置;
- 无效城市 → 400 VALIDATION_ERROR 中文结构化错误(未找到该城市),零静默回退上海;无城市旧契约兼容(默认中国标准时区);
- Liuren 输入契约:city 字段 + city 优先 timezone(冲突 warning);ValidationError 字段级中文消息透出;validation warnings 透出到 API;
- Liuren Truth 不变:Calculator 仅用本地 date/time(§24 审计);同占时多城市盘面一致性断言;
- 新增 verify-chinese-location(38 checks)/verify-stage6i-product-regression(37 checks)/e2e-stage6i(E2E-01..15 + §49 矩阵,24 checks,真实 DeepSeek ×8);
- 全量回归:33 verify 脚本全 PASS;lint/typecheck/build/git diff --check PASS;platform core 0 修改;
- Warnings:城市 registry MVP 8 城市/无地图 autocomplete/英文别名保留兼容/模型偶发瞬时失败 E2E 自动重试;
- Next stage:Stage 7(账户/持久化 DB/多实例限流/分析)或生产部署准备。

## 2026-08-15 — Stage 6-H: Product Exposure + Frontend Integration Acceptance(STAGE 6 COMPLETE)

- 产品曝光验收:5 production Method(astrology/bazi/liuren/tarot/meihua)全部真实可用;production 显示 coming-soon = 0;Astrology = FIXED;
- MethodPublicStatus 机制(production/beta/coming-soon/hidden);methods.ts 单一真源 + ctaLabel;production 徽标「立即体验」;
- 修复 Astrology 结果页白屏:evidence 契约漂移(Stage 6-B 数组 → 6-C Record)→ POST /api/readings/astrology 恢复 34-item 证据数组 + verification 独立字段;
- 修复 Liuren interpret 500:FOUR_LESSONS_CONFLICT 守卫对四课 pair 格式("第N课X加Y")的误报(consistency.ts 增加 pair 解析,上神=第 2 支);
- Liuren/Meihua → production;Ziwei/Liuyao/Qimen → coming-soon(无 runtime,修正历史 active 漂移);East 页「东方三大体系」;
- 新增 Gate/E2E:verify-method-exposure.mjs(8 checks)、verify-stage6-product-gate.mjs(3 checks)、e2e-product-exposure-6h.mjs(Browser E2E-01..15,32 checks,真实 DeepSeek);
- 工程修复:Next 15 route.ts 生成类型 TS2344(errorResponse 去导出,5 routes);Button variant outline→ghost(4 组件);
- 全量回归:31 verify 脚本全 PASS;typecheck/lint/build/git diff --check PASS;platform core(interpretation-core/src/platform/)0 修改;
- Warnings:Playwright 不可用(HTTP 级等价覆盖浏览器验收)/ AstrologyMethodPage.tsx 遗留组件(Stage 7 清理)/ Knowledge MVP;
- Next stage:Stage 7(账户/持久化 DB/多实例限流/分析)或生产部署准备。

## 2026-08-15 — Stage 6-G: Meihua Knowledge + Skill + Reusable Platform Vertical Slice(STAGE 6 COMPLETE)

- Meihua(梅花易数)成为第五个真实 Method;Stage 6 MVP 五 Method 完成(5/5:astrology/bazi/liuren/tarot/meihua),Stage 6 Overall: COMPLETE;
- LLM 只解释已经生成的卦象,绝不起卦;Deterministic Divination Engine 独立于 LLM,输出 immutable Divination State;
- 八卦 Registry(先天卦数 1-8)+ 64 卦 Registry(King Wen 序列,linePattern 由上下卦拼接);
- V1 起卦模式:number(mod 8/mod 6,余数 0 → 坤/动爻 6)+ time(农历年支序+月+日+时辰,复用 lunar-javascript);变卦 flip 动爻;互卦 2-4/3-5 爻;体用(IMPLEMENTED);
- New schema:packages/schemas/src/meihua.ts;New features:method-core/src/meihua/features.ts(meihua.* 白名单);
- New interpretation-core/src/meihua/:retrieval(query-aware)/consistency(guard)/interpretation/chat/method-runtime;
- New knowledge:knowledge/meihua(20 条);New skill:skills/eastern/meihua/core-reading(HARD RULES:NEVER generate/recalculate/alter hexagram…);
- New API:/api/readings/meihua(create/get/interpret/chat/delete);New UI:/method/meihua → MeihuaReadingPage(六爻渲染 Visualization Only);
- Five-method isolation + prompt injection boundary + guard fail-closed;
- Verification:verify-meihua-engine 13 + verify-meihua-production 16 + verify-five-method-gate 6;全量 29 个 verify 脚本 PASS;E2E-01..13(真实 DeepSeek)全通过;前四 Method 全回归 PASS;
- Platform reuse:sharedFilesChanged=5(index 导出/d.ts 类型声明/页面接线),platformCore=0;methodSpecific=22 files/~2326 lines + 20 knowledge;
- ADR-015:Meihua Divination Truth Model;stage6_platform_final_report.json(5/5 COMPLETE);
- Known warnings:knowledge MVP / 只有 number+time 起卦 / 体用 IMPLEMENTED / 进程内限流 / 无第二 LLM;
- Next stage:Stage 7(平台增强或生产部署准备,等待下一明确指令)。
## 2026-08-15 — Stage 6-F: Tarot Knowledge + Skill + Controlled Draw Vertical Slice

- Tarot 成为第四个真实 Method,验证公共 Method Platform 支持"受控随机状态"(STRONG_REUSE,platform core 零修改);
- LLM 只解释已抽出的牌,绝不负责抽牌;Controlled Draw Engine 独立于 LLM,输出 immutable Draw State;
- Canonical Deck:78 张(RWS style 22 Major + 56 Minor),cardId 稳定主键;Spread Registry:single-card + three-card(past/present/future);
- Draw Engine:crypto(生产)/seeded-test(可复现回归);without replacement;orientation 引擎决定;upright-only 尊重用户;
- New schema:packages/schemas/src/tarot.ts(TarotDrawState/TarotFeatureSet/TarotInterpretation);
- New features:method-core/src/tarot/features.ts(tarot.* 白名单);
- New interpretation-core/src/tarot/:retrieval(query-aware)/consistency(guard)/interpretation/chat/method-runtime;
- New knowledge:knowledge/tarot(89 条,项目自建摘要,现代牌义书不进入 Production);
- New skill:skills/western/tarot/core-reading(HARD RULES:NEVER draw/redraw/alter cards/orientation/positions/drawId…);
- New API:/api/readings/tarot(create/get/interpret/chat/delete;不接受客户端指定牌);
- New UI:/method/tarot → TarotReadingPage(牌阵选择 → 翻牌 → 解读 → 追问;Frontend 零 Truth);
- Four-method isolation(Astrology/Bazi/Liuren/Tarot)+ prompt injection boundary + guard fail-closed;
- Verification:verify-tarot-engine 12 + verify-tarot-production 17;全量 26 个 verify 脚本 PASS;E2E-01..12(真实 DeepSeek)全通过;前三 Method 全回归 PASS;
- Platform reuse:sharedFilesChanged=5(index 导出/页面接线/golden 回填),platformCore=0;methodSpecific=21 files/~1998 lines + 89 knowledge;
- ADR-014:Tarot Controlled Draw Truth Model;
- Known warnings:knowledge MVP / 只有 single+three-card / 文字卡片 / 进程内限流 / 无第二 LLM;
- Next stage:Stage 6-G(第五 Method 或平台增强)。
## 2026-08-15 — Stage 6-E: Liuren Knowledge + Skill + Reusable Platform Vertical Slice

- Liuren(大六壬)成为第三个真实 Method,验证 Stage 6-C/6-D 公共 Method Platform 跨方法复用(STRONG_REUSE,platform core 零修改);
- 自研确定性起课引擎 method-core/src/liuren:天地盘/四柱干支/月将(中气定将)/占时/四课/三传九宗门/贵人/十二天将(ADR-008 冻结);
- New schema:packages/schemas/src/liuren.ts(LiurenChartData/LiurenFeatureSet/LiurenInterpretation,复用 VerificationStatus);
- New deterministic features:method-core/src/liuren/features.ts(featureIds 白名单 liuren.*,无 LLM);
- New interpretation-core/src/liuren/:retrieval(query-aware)/consistency(guard)/interpretation/chat/method-runtime;
- New skill:skills/eastern/liuren/core-reading(HARD RULES + 非宿命化安全边界);
- New knowledge:knowledge/liuren(18 条 + SOURCES,全部 provenance);
- New API:/api/readings/liuren(create/get/interpret/chat/delete,共享 lifecycle + 限流 + 结构化错误);
- New UI:/method/liuren → LiurenReadingPage(结构化表单 + 天地盘/四课/三传/解读/追问);
- Three-method isolation(Astrology/Bazi/Liuren 证据/Feature/Skill 全隔离)+ prompt injection boundary + guard fail-closed;
- Verification:verify-liuren-calculator 16 + verify-liuren-production 22;全量 24 个 verify 脚本 PASS;E2E-01..10(真实 DeepSeek)全通过;Astrology + Bazi 全回归 PASS;
- Platform reuse:sharedFilesChanged=6(index 导出 + d.ts 类型声明 + 重复导出清理),platformCore=0;methodSpecific=22 files/~2432 lines + 18 knowledge;
- ADR-008:大六壬计算口径冻结(月将中气定将/昼夜/天地盘/四课/九宗门/贵人/布将;流派差异诚实标注);
- Known warnings:liuren knowledge MVP / 三传九宗门 IMPLEMENTED(独立对拍待补)/ 遁干神煞流年 V1 外 / 进程内限流 / 无第二 LLM;
- Next stage:Stage 6-F(第四 Method 或 Liuren 增强)。
## 2026-08-15 — Stage 6-D: Bazi Knowledge + Skill + Reusable Platform Vertical Slice

- Bazi 成为第二个真实 Method,验证 Stage 6-C 公共 Method Platform 可复用(STRONG_REUSE,platform core 零修改);
- Bazi Calculator 冻结(继承 stage3/5):四柱/五行/十神/大运,lunar-javascript@1.7.7,56 VERIFIED Golden + 74 Regression;
- New schema:packages/schemas/src/bazi-reading.ts(BaziReading/BaziFeatureSet/BaziInterpretation,复用 VerificationStatus);
- New deterministic features:method-core/src/bazi/features.ts(featureIds 白名单,无 LLM);
- New interpretation-core/src/bazi/:retrieval(query-aware)/consistency(guard)/interpretation/chat/method-runtime;
- New skill:skills/eastern/bazi/core-reading(HARD RULES + 非宿命化安全边界);
- New API:/api/readings/bazi(create/get/interpret/chat/delete,共享 lifecycle + 限流 + 结构化错误);
- New UI:/method/bazi → BaziReadingPage(结构化表单 + 四柱/日主/五行/十神/解读/追问);
- Cross-method isolation(Bazi↔Astrology evidence/feature/skill 全隔离)+ prompt injection boundary + guard fail-closed;
- Verification:verify-bazi-production 22 checks;全量 22 个 verify 脚本 PASS;E2E-01..10(真实 DeepSeek)全通过;Astrology 全回归 PASS;
- Platform reuse:sharedFilesChanged=3(index 导出),platformCore=0;methodSpecific=18 files/~1947 lines;
- Known warnings:knowledge MVP / 大运数值对拍待补 / 藏干十神 V1 外 / 进程内限流 / 无第二 LLM;
- Next stage:Stage 6-E(第三 Method 或 Bazi 增强)。

## 2026-08-15 — Stage 6-C: Astrology Production Hardening + Reusable Method Infrastructure

- Method Platform(interpretation-core/src/platform):errors(PlatformErrorImpl/statusOf/isRetryable/isDeterministicRejection)、observability(PlatformObserver requestId/events/timing/redact + VersionAudit)、repository(FileSystem 持久化 + 重启恢复 + InMemory)、method-registry(MethodRuntime contract + 注册表)、lifecycle(create/interpret/chat/delete + graceful degradation + withBoundedRetry + withTimeout)、rate-limit(FixedWindowRateLimiter,429 RATE_LIMITED);
- Astrology 迁移到公共 contract:registerAstrologyRuntime(createChart/interpret/chat);versionAudit 落地(engine/schema/skill/knowledge/prompt/provider/model);
- Query-aware evidence:retrieveAstrologyEvidenceByQuery(coverage 指标;中英映射;保守回退);chat 使用 selectedEvidence(平均削减 ~90% evidence chars);
- Production API:create/read/interpret/chat/delete 全走共享 FileSystemReadingRepository + 限流;ValidationError→400;高纬 422 CALCULATION_REJECTED;MODEL_TIMEOUT 504 且 chart 保留;guard-fail 不写入 interpretation;
- SVG Wheel(AstrologyWheel):纯可视化,(270-lon) 映射与验证器一致;ReadingPage 渲染;
- Verification:verify-astrology-production 27/27、verify-astrology-wheel 7/7;21 项 verify 全 PASS;E2E-01..09(真实 DeepSeek)全通过;lint/typecheck/build PASS;
- Calculator freeze 零回归(Stage 6-A.1/6-B 全部基线 PASS;Pluto/Retrograde 保持 IMPLEMENTED);
- Known warnings:knowledge MVP 43 条 / 进程内限流(多实例需 Redis)/ 无第二 LLM / SVG wheel 无交互;
- Next stage:Stage 6-D(第二真实 Method 迁移验证 或 Astrology 增强)。

## 2026-08-15 — Stage 6-B: Astrology Knowledge + Skill + Vertical Slice

- Astrology Calculator baseline unchanged(继承 stage6a1-astrology-verified @ 3fb7415);
- Astrology Skill version: astrology-core-reading@0.1.0;
- Astrology Knowledge version: astrology-knowledge@0.1.0(43 条);
- New API:/api/readings/astrology(create/get/interpret/chat);
- New UI:/method/astrology(AstrologyReadingPage);
- Known warnings:SVG wheel deferred / knowledge MVP / chat full-bundle evidence / Pluto+Retrograde IMPLEMENTED / memory store;
- Next stage:Stage 6-C(加固)或下一 MVP Method。