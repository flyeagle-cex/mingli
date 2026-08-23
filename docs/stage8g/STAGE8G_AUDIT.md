# STAGE 8-G.1 内容 / SEO / 上线就绪审计

> 审计时间:本会话(静态审计,未启动站点;服务器可能关闭,结论基于源码快照)。
> 审计范围:apps/web + packages/* + repo-root knowledge/。
> ⚠️ 关键上下文:工作树有未提交的 8-G 改动(git HEAD=stage8f;git status 显示 12 个 M + learn/[method]/,learn/glossary/,privacy/ 为 ??)。本报告记录当前快照;审计过程中被并发修改的文件:sitemap.ts / robots.ts / layout.tsx / next.config.ts / learn/page.tsx / share/[token]/route.ts / Footer.tsx / pricing / account/* / admin/* / knowledge-index.ts。

---

## §1 执行摘要

**总体结论:PARTIAL。** 8-G 的「公开可索引白名单 + 私有页 noindex + 结构化数据 + 法律页」骨架已基本落地(未提交),但存在 1 个潜在 P0 SEO 反噬、1 个 P0 分析漏斗空转,以及若干 P1 缺口。

### P0(上线前必须处理)
1. **首页可能被 noindex(反噬)**。next.config.ts 对全部路径下发 `X-Robots-Tag: noindex`,再对白名单 `/(east|west|about|learn|learn/.+|method/[^/]+|privacy|terms|$)` 下发 `index`。其中 `$` 意图匹配首页 `/`,但 path-to-regexp 中 `$` 是字面量,不匹配 `/` → 首页只命中 blanket noindex。**必须运行时验证**并把首页锚点改为正确写法(如 `/` 或 `/($|)`)。
2. **分析漏斗客户端完全未接线**。/api/analytics/track 的 ALLOWED 白名单含 12 个事件,但全仓库**无任何客户端调用**(组件 fetch 只有 readings/calculators/locations/interpret/chat)。§72 漏斗 12 步中 9 步零事件;仅有的 3 个事件(reading_completed / share_created / favorite_added)是服务端触发,且 reading_completed 硬编码 `userId:null, anonId:null`。
3. **基准 URL 不一致 + 无 canonical**。metadataBase 用 `APP_URL`,而 sitemap.ts/robots.ts 用 `SITE_URL`(默认 `http://localhost:3199`)。全站**零** canonical/alternates(Next 不会自动生成),生产环境若漏设 SITE_URL,sitemap 会指向 localhost。

### P1(上线前建议处理)
- **无 og:image / twitter card**;public/ 仅 `icon.svg`。
- **/account/billing 孤儿页**(账户页只链 history/favorites/usage,无 billing 入口)。
- **/learn 主题标签中英混排**:TOPIC_ZH 缺 relationship/topics/transmissions/concepts/rules/synthesis/major/minor/positions/suits 等 10 个实际 topic,原样显示英文 slug;frontmatter.ts 的 VALID_TOPICS 也过期。
- **apps/web/.env.example 与 env.ts 脱节**(文档用 AI_API_KEY/AI_PROVIDER,env.ts 读 DEEPSEEK_API_KEY)。
- 结构化数据仅 WebSite JSON-LD,无 BreadcrumbList/Article/FAQPage。
- 工作树未提交 + 未跑 lint/typecheck/build,8-G 改动尚缺 Gate 验证。

---

## §2 SEO 基础设施审计表

| 项 | 状态 | 证据 |
|---|---|---|
| sitemap.ts | READY(有缺口) | 含 / /east /west /learn /learn/glossary /about + /method/<5 production> + /learn/<5> + /learn/<method>/<entry>(listKnowledgeEntries())。**不含** /pricing /privacy /terms /login /register /account /admin /api /share。BASE=`process.env.SITE_URL ?? 'http://localhost:3199'`(默认 localhost,见 P0-3)。 |
| robots.ts | READY | `allow:'/'` + `disallow:['/account/','/admin','/login','/register','/api/','/share/','/pricing']` + sitemap=`BASE+'/sitemap.xml'`。 |
| manifest.ts | PARTIAL | name/short_name/description/start_url/standalone;icons 仅 `{src:'/icon.svg', sizes:'any', type:'image/svg+xml'}`;无 192/512 PNG maskable、无 apple-touch-icon。 |
| metadataBase | READY(8-G 新增) | layout.tsx `metadataBase: new URL(process.env.APP_URL ?? 'http://localhost:3199')`。 |
| canonical / alternates | MISSING | 全仓库 grep `alternates|canonical` 仅 meihua 的 canonicalName(域对象字段),无任何 metadata 层 canonical/alternates。 |
| 根 layout metadata | READY | title.template `'%s | fate-platform'`、description、openGraph(title/description/type=website/siteName/locale=zh_CN)。**无 og:image、无 twitter card**。 |
| 结构化数据 | PARTIAL | layout.tsx 注入 `<script type="application/ld+json">` WebSite(name/alternateName/description/inLanguage)。**无 FAQPage/Article/BreadcrumbList**。 |
| og:image | MISSING | 全站无 `images:`/og:image;public/ 仅 icon.svg。 |
| trailingSlash / query | NOT_APPLICABLE | next.config.ts 无 trailingSlash/i18n/locale;无 next-intl、无 en/ 目录。 |
| CSP | READY | middleware.ts 注入 nonce CSP(script-src 'self' nonce;style unsafe-inline;frame-ancestors none;connect-src 'self' → 会阻断任何第三方分析 SDK)。 |
| X-Robots-Tag(页头) | PARTIAL | 见 §5;blanket noindex + 白名单 index;首页锚点 `$` 可疑(P0-1)。 |

### 逐页 metadata 覆盖(22 个 page.tsx)

| 路由 | metadata | robots:noindex | 备注 |
|---|---|---|---|
| / (page.tsx) | ✓ title+desc | ✗(未设,依赖页头) | 无 og |
| /about | ✓ | ✗ | — |
| /east | ✓ | ✗ | — |
| /west | ✓ | ✗ | — |
| /learn | ✓ | ✗ | — |
| /learn/glossary | ✓ | ✗ | — |
| /learn/[method] | ✓ generateMetadata | ✗ | — |
| /learn/[method]/[entry] | ✓ generateMetadata | ✗ | — |
| /method/[slug] | ✓ generateMetadata | ✗ | 无 og/robots |
| /account | ✓ | ✓ | — |
| /account/history | ✓ | ✓ | — |
| /account/favorites | ✓ | ✓ | — |
| /account/billing | △ 仅 robots | ✓ | 无 title/desc |
| /account/usage | △ 仅 robots | ✓ | 无 title/desc |
| /admin | △ 仅 robots | ✓ | 无 title/desc |
| /admin/payments/review | △ 仅 robots | ✓ | 无 title/desc |
| /admin/payments/review/[id] | ✗ | ✗ | 'use client' 页面 |
| /pricing | △ 仅 robots | ✓ | 无 title/desc |
| /privacy | ✓ | ✗ | 8-G 新增 |
| /terms | ✓ | ✗ | 8-G 新增 |
| /login | ✗ | ✗ | 'use client' |
| /register | ✗ | ✗ | 'use client' |
| /dev/design-system | ✓ | ✓ | 开发页 |

**缺 metadata 的页**:/login、/register、/admin/payments/review/[id](三者均为 'use client' 页面;登录/注册依赖 robots.txt + 页头 noindex 兜底)。
**仅有 robots 无 title/description 的页**:/account/billing、/account/usage、/admin、/admin/payments/review、/pricing(均 noindex,SEO 影响低,但标题会退回根默认)。

### /share/[token] robots(当前)
8-G 已修复:200 有效分享 → `<meta name="robots" content="noindex,nofollow"/>` + `X-Robots-Tag: noindex, nofollow`;404 → noindex + X-Robots-Tag noindex。(审计早期快照曾为 `content="index"`,已被并发修复。)

---

## §3 内容清单

### 方法(单一真源 config/methods.ts)
- Production(5):bazi 八字 / liuren 大六壬 / meihua 梅花易数(east);astrology 西洋占星 / tarot 塔罗(west)。
- Coming-soon(8):ziwei/liuyao/qimen/xiaoliuren/taiyi/qizheng(east);lenormand/numerology(west)。
- 每方法字段:id/slug/name/shortName/side/publicStatus/tagline/description/suitableFor/inputType/ctaLabel/inputLabel/resultContains/suggestedQuestions。
- **方法页与东/西卡无内容重复**:/method/[slug] 与 MethodHall 均读同一 config(DRY);tagline(卡片)与 description(方法页)是不同粒度字段,语义有重叠但非复制。

### 知识条目(knowledge/<method>/entries/**/*.md)
实测 **256 条**(任务口径 263,差 7;见下),全部 status=reviewed/verified,无 draft 进入索引:

| 方法 | 条目 | topic 分布 | status |
|---|---|---|---|
| bazi | 75 | basics 8, branches 12, calendar 4, dayun 5, relations 9, relationship 7, shishen 10, stems 10, topics 5, wuxing 5 | reviewed 13 / verified 62 |
| liuren | 24 | basics 8, relations 1, topics 6, transmissions 9 | verified 24 |
| meihua | 25 | concepts 11, rules 1, topics 5, trigrams 8 | verified 25 |
| astrology | 43 | angles 2, aspects 5, houses 12, planets 10, signs 12, synthesis 2 | verified 43 |
| tarot | 89 | major 22, minor 56, positions 4, rules 3, suits 4 | verified 89 |

- frontmatter 可解析字段(parseFrontmatter):id/method/topic/title/status/tags/sources;body 分节(parseBodySections):## Summary / Professional / Rules / Cautions。学习页只渲染 Summary+Cautions+tags,不渲染 Rules/Professional(§124 纪律,正确)。
- 条目示例(knowledge/bazi/entries/basics/bazi.md、day-master.md)字段齐全可解析。

### /learn 机制(knowledge-index.ts)
- `LEARN_METHODS` = 5 方法(含中文 label)。`listKnowledgeEntries()` 遍历 repo-root `knowledge/<method>/entries`,解析 frontmatter,跳过 draft/空 title,产出 LearnEntry(method/topic/title/status/summary[240]/cautions[4]/tags[6]/slug/fileName)。
- 路由:/learn(枢纽)、/learn/glossary(术语表)、/learn/[method](按 topic 分组)、/learn/[method]/[entry](概念页)。
- `knowledgeBase()` 按 cwd 相对路径探测 knowledge/(构建期若找不到目录,sitemap 概念页会为空 —— 需验证构建产物)。

### 术语表(glossary)
- 已存在 /learn/glossary,但为「条目标题 + 60 字 summary」索引,**非**独立带定义的跨体系术语表;无 术语/glossary 数据源文件。

### 内容缺口
1. TOPIC_ZH 与实际 topic 不匹配(10 个英文裸串见 §8)。
2. 无独立术语定义数据(glossary 复用条目 summary)。
3. coming-soon 8 方法无任何知识条目(learn 页对空方法显示 CONTENT_REQUIRED,符合「不假装有内容」纪律)。
4. 无 FAQ/教程长文内容。

---

## §4 内部链接与死链审计

### 字面 href 目标(17 个,均命中现有路由,无死链)
`/ /about /account /account/favorites /account/history /account/usage /admin /admin/payments/review /east /learn /learn/glossary /login /method/astrology /method/bazi /method/liuren /register /west`

### 动态链接(模板串)
`/method/[slug]`(MethodGrid `${baseHref}/${method.slug}`)、`/method/{m}?reading={id}`(account)、`/learn/{method}/{slug}`(learn/glossary/[method])、`/admin/payments/review/{id}`、`/admin/payments/review?status=`、`/share/{token}`(由 /api/readings/[id]/share 生成)。

### 死链
**未发现**(所有字面目标均有 page.tsx;/terms /privacy 已补齐页面)。

### 孤儿页
| 页 | 入链 | 判定 |
|---|---|---|
| /pricing | 无(grep 无任何 href) | 有意(支付冻结;noindex+robots disallow) |
| /account/billing | 无(账户页未链 billing) | **疑似遗漏** —— /account 有 history/favorites/usage 却无 billing |
| /dev/design-system | 无 | 有意(开发页,noindex) |
| /privacy /terms | Footer 已链(8-G 补) | ✓ 非孤儿 |

---

## §5 私有页面索引保护现状

三层防护(页头 noindex + robots.txt disallow + 页级 metadata robots):

| 页 | 页级 robots | robots.txt | X-Robots-Tag |
|---|---|---|---|
| /account、history、favorites、billing、usage | ✓(billing/usage 8-G 补) | /account/ | blanket noindex |
| /admin、/admin/payments/review | ✓ | /admin | blanket noindex |
| /admin/payments/review/[id] | ✗ | /admin | blanket noindex |
| /login /register | ✗ | disallow | blanket noindex |
| /pricing | ✓(8-G 补) | disallow | blanket noindex(不在白名单) |
| /share/[token] | route 内 meta+头 noindex | /share/ | blanket noindex(8-G 移出白名单) |
| /dev/design-system | ✓ | — | blanket noindex |

sitemap/robots 处理:robots disallow 覆盖 /account/ /admin /login /register /api/ /share/ /pricing;sitemap 排除所有私有 + share + pricing + api + coming-soon。
**缺口**:/admin 用 `/admin`(前缀,覆盖子路径)✓;/account 用 `/account/`(带尾斜杠,严格匹配 `/account` 本身可能漏网,但 /account 匿名会 redirect /login + 页级 noindex 兜底)。

---

## §6 Analytics 漏斗缺口

### trackEvent 全部调用点(服务端,5 处发事件)
| 文件:行 | event | 说明 |
|---|---|---|
| server/owner.ts:59 | reading_completed | recordReadingCreated 内;**userId:null,anonId:null**(身份丢失) |
| api/readings/[id]/share/route.ts:39 | share_created | — |
| api/readings/[id]/favorite/route.ts:26 | favorite_removed | 不在 /api/analytics/track ALLOWED 集 |
| api/readings/[id]/favorite/route.ts:31 | favorite_added | — |
| api/readings/[id]/feedback/route.ts:56 | feedback_submitted | — |

### /api/analytics/track 白名单(12)
landing_view, method_selected, reading_started, form_submitted, calculation_success, interpretation_success, reading_completed, evidence_opened, chat_followup, favorite_added, share_created, feedback_submitted。

### §72 漏斗逐项
| 步骤 | 状态 |
|---|---|
| landing | ❌ landing_view 在 ALLOWED 但**无任何客户端调用** |
| east/west selected | ❌ **连事件名都没有**(白名单外) |
| method selected | ❌ method_selected 未触发 |
| reading started | ❌ reading_started 未触发 |
| form submitted | ❌ form_submitted 未触发 |
| calculation success | ❌ calculation_success 未触发 |
| interpretation success | ❌ interpretation_success 未触发 |
| reading completed | ⚠️ 仅服务端(owner.ts),身份 null |
| evidence opened | ❌ evidence_opened 未触发 |
| chat follow-up | ❌ chat_followup 未触发 |
| favorite | ⚠️ 仅服务端 favorite_added/removed |
| share | ✅ share_created 服务端 |

**结论**:12 步中 9 步零事件、2 步仅服务端半覆盖、1 步完整。客户端从未 fetch /api/analytics/track(组件 22 处 fetch 均为 readings/calculators/locations/interpret/chat)。实际 _events.jsonl 仅含 reading_completed/share_created/favorite_added/feedback_submitted,印证客户端漏斗空转。

### track payload / 隐私
接受 `{event(白名单), method(≤20 字符), success(bool), latencyMs(number)}`;存储 AnalyticsEvent `{id,createdAt,event,method,userId,anonId,success,latencyMs}`。userId 来自 currentUser,anonId 来自匿名 cookie。无 prompt/出生信息/对话全文 —— 隐私字段控制良好。

---

## §7 隐私 / 法律 / 安全现状

### 法律页
- **/privacy**(8-G 新增):技术性隐私说明(收集什么/用途/分享/删除),标注 `LEGAL_REVIEW_RECOMMENDED`,自称「不构成正式法律合规结论」。
- **/terms**(8-G 新增):信息性使用条款草案(服务性质/使用规范/版权/免费阶段/免责),标注 `LEGAL_REVIEW_RECOMMENDED`。
- **/about#disclaimer**:使用声明。
- Footer legal:「本站内容仅用于文化探索与娱乐参考,不代替医学、法律、财务等专业意见。© 2026 fate-platform」。
- 首页文化探索声明 + 分享页「使用声明」段 + 结果页「仅文化探索用途」。

### XSS / 转义
- share route `esc()` 转义 & < > " ;内容均放入文本节点(非属性),文本上下文安全;method 为受控枚举。**未转义单引号/反引号**,但当前无双引号属性上下文使用,风险低。
- JSON-LD 为静态字符串 `JSON.stringify` + dangerouslySetInnerHTML,无用户数据,安全。

### CSP / 安全头
- middleware nonce CSP(见 §2);next.config:X-Content-Type-Options nosniff / X-Frame-Options DENY / Referrer-Policy strict-origin-when-cross-origin / Permissions-Policy camera/mic/geolocation=none。

### 密钥扫描(git)
**干净**。git grep 命中 `sk-[A-Za-z0-9]{16,}`×5、`AUTH_SECRET=…`×1、`ALIPAY_PRIVATE_KEY/BEGIN PRIVATE KEY`×3 —— 全部位于 scripts/verify-stage8e.mjs 测试夹具与 docs/stage8e/*.md(脱敏自测用例),**非真实密钥**。磁盘上存在 .tmp-secret8e.txt / .tmp-rec*.txt(已被 .gitignore 的 .tmp-secret*/ .tmp-rec* 忽略,未入库),属磁盘卫生项。

---

## §8 双语现状

- **无英文页 / 无 locale 路由 / 无 next-intl**;html lang="zh-CN"(含 share route)。metadata openGraph.locale=zh_CN;JSON-LD inLanguage=zh-CN。
- 方法名中文一致:八字/大六壬/梅花易数/西洋占星/塔罗。
- **混排点**:astrology UI 残留英文 —— AstrologyMethodPage/AstrologyReadingPage 标题 "Natal Chart"、"Western Astrology"、"生成 Natal Chart"、"Natal Chart 阅读";owner.ts 摘要 fallback `'Natal Chart'`。与中文「星盘/西洋占星」并存(轻微一致性,非阻断)。
- admin 审核页按钮为英文(Refresh Provider Status / Retry Fulfillment / Issue Refund 等,admin-only)。
- **/learn 主题标签英文裸串**(TOPIC_ZH 缺失):relationship、topics、transmissions、concepts、rules、synthesis、major、minor、positions、suits 会原样显示;且 TOPIC_ZH 的 majors/minors/cards/spreads/hexagrams 与实际数据(tarot 用 major/minor/suits/positions)对不上。

---

## §9 Launch 配置现状

### 环境变量
- **根 .env.example**:DEEPSEEK_API_KEY / DEEPSEEK_BASE_URL / AUTH_SECRET / ADMIN_EMAILS / APP_URL / SITE_URL=http://localhost:3199 / INFRA_MODE / FATE_DATA_DIR / DATABASE_URL / DATABASE_SSL / 池参数 / REDIS_URL / 支付段(PAYMENT_ENABLED=false、PAYMENT_MODE=sandbox、ALIPAY_*、支付运营 10 余项)。
- **apps/web/.env.example(脱节)**:DATABASE_URL / AI_PROVIDER / AI_MODEL / AI_API_KEY / NEXT_PUBLIC_APP_URL / BAZI_CALCULATOR_MODE / DEEPSEEK_API_KEY。⚠️ env.ts 实际读 `DEEPSEEK_API_KEY`(非 AI_API_KEY),且无 PAYMENT_* —— 此文件已过期。
- **无 PUBLIC_BETA_ENABLED**(全仓库 grep 0 命中);无 beta 开关变量。
- 生产 fail-fast(env.ts assertProductionEnv/assertProductionInfrastructure):缺 AUTH_SECRET/DEEPSEEK_API_KEY/APP_URL/DATABASE_URL/REDIS_URL 或存储非 postgres → 启动失败。

### 支付冻结证据
- PAYMENT_ENABLED=false(根 .env.example);paymentOpsConfig()(payments/config.ts)与 paymentConfig()(alipay-provider.ts)读同一开关;checkout route 返回 `PAYMENT_DISABLED`;pricing/billing 页显示「购买功能暂未开放」;webhook 仍履约(注释明确)。

### 额度 / 定价来源
- **配额**:plans 表种子(002b_commercial_seed.sql):FREE {reading 3/日, chat 5/日, reading 5 credits, chat 2 credits, 禁 credit};MEMBER {10/30, 5/2, 允许 credit}。
- **pricing_versions**:READING_STANDARD=5 credits、CHAT_FOLLOWUP=2 credits(server/economy/pricing.ts 查表)。
- **purchasable_products**:CREDIT_SMALL 100 credits ¥10.00、CREDIT_MEDIUM 300 ¥25.00、MEMBER_30D ¥15.00、MEMBER_90D ¥38.00(注释标「测试定价,上线前由产品确认」)。
- 模型成本 model_cost_versions:deepseek-chat = CONFIG_REQUIRED(不猜价)。

### 限流
- ops.ts:LOGIN 10/min、REGISTER 5/min、FEEDBACK 10/min、SHARE 10/min。
- 各方法 _limiter.ts:create 30/min、interpret 20/min、chat 20/min;经 infra.consumeRateLimit(共享 RateLimitStore,POST /api/auth/login|register、/api/readings/*/[id]/{chat,interpret} 均接线)。

---

## §10 8-G 实施建议(仅基于上述发现,按序)

1. **修复首页 noindex(P0)**:验证并修正 next.config.ts 白名单首页锚点 `$`(改为 `/` 或显式首页规则);确认 /east /west /about /learn* /method/* /privacy /terms 最终 `X-Robots-Tag: index` 且无重复冲突头。
2. **接线上线分析漏斗(P0)**:在 landing/east|west 选择/method 选择/reading 表单提交/计算成功/interpret 成功/evidence 打开/chat 追问处调 `POST /api/analytics/track`(新增客户端 fire-and-forget helper);补 east/west_selected 事件到 ALLOWED;修复 owner.ts reading_completed 传真实 userId/anonId。
3. **统一基准 URL(P0)**:sitemap/robots 改用 APP_URL(或统一到单一 SITE_URL 变量);补每页 `alternates.canonical`(依赖 metadataBase)。
4. **补 og:image + twitter card(P1)**:生成 1200×630 PNG(public/og/),根 layout openGraph.images + twitter;同步补 manifest 192/512 PNG 图标。
5. **修 /account/billing 孤儿(P1)**:在 /account 账户操作区加「账单与订单」链接。
6. **补全 TOPIC_ZH 并清理 topic 脏值(P1)**:映射 relationship/transmissions/concepts/rules/synthesis/major/minor/positions/suits(以及清理 bazi/liuren/meihua 中字面值 "topics");同步更新 knowledge-core VALID_TOPICS。
7. **补 BreadcrumbList / Article JSON-LD(P1)**:/learn/[method]/[entry] 加 Article/FAQPage + BreadcrumbList;/learn 层级补 BreadcrumbList。
8. **收敛 .env.example(P1)**:apps/web/.env.example 对齐 env.ts(DEEPSEEK_API_KEY)并补齐 PAYMENT_*;或删除该文件只保留根示例。
9. **提交并跑 Gate**:8-G 工作树未提交;跑 pnpm lint/typecheck/build 验证 sitemap 概念页非空、/terms /privacy 构建通过、/learn 动态页正常。
10. **法务复核**:/privacy /terms 现为 LEGAL_REVIEW_RECOMMENDED 草案,上线前替换正式版本。
