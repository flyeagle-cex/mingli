# STAGE 8-F.1 产品体验审计(fate-platform)

> 文档路径:docs/stage8f/STAGE8F_UX_AUDIT.md · 生成:Stage 8-F.1
> 范围:apps/web(App Router)+ packages/ui(@fate-platform/ui)+ Tailwind 设计系统
> 方法:真实代码静态阅读(glob/grep/read)+ 运行站点 HTTP 抓取;未执行任何真实 AI 解读调用(不消耗 quota)。
> 诚实声明:①站点已运行(127.0.0.1:3199 已有服务,HTTP 抓取成功,见 §7);②审计期间代码处于**活跃修改**——Stage 8-F 正在把「阅读模式 / 依据面板 / 建议追问 / 时区选择」落到八字切片,审计过程中观察到 BaziReadingPage.tsx 330→373 行、新增 EvidencePanel/SuggestedQuestions/TimeZoneSelect/GenerationSteps 组件、methods.ts 285→309 行。以下结论以抓取时点快照为准,并标注「已落地 / 未落地」。

---

## 1. 执行摘要

- 站点可运行,首页/双入口/方法详情/账户/后台共 17 个 page 路由 + 1 个 route-handler 分享页(/share/[token]),全部 GET 返回 200(未知方法 slug 也返回 200 而非 404,见 §2)。
- 5 个方法(八字/大六壬/梅花/占星/塔罗)共享同一垂直切片骨架,但**八字已升级为 Stage 8-F 参考实现,其余 4 个方法停留在 Stage 6 旧骨架**,是本次最大的不一致源(阅读模式/加载反馈/依据面板/建议追问 4 项能力仅八字具备)。
- 设计系统 token 体系完整(30 个颜色 token + 排版/间距/圆角/动效 token),但**产品页大量手写原生 input/select,绕过了 @fate-platform/ui 的 Input/Select/Textarea 组件**;AstrologyWheel 与分享页硬编码非 token 颜色。
- 品牌合规:全站 0 处命中「命中注定/天机/灾难/凶/克」等禁用词;支付冻结合规:普通用户无任何购买/支付 CTA(见 §6.20)。
- P0 极少:核心「开始→排盘→解读→追问」链路已打通,无主按钮失效;唯一明确的 P0 是**历史记录「打开」丢失已保存的 AI 解读**。

---

## 2. 路由审计表

> 状态:all GET 200(见 §7)。"not found" 表示不存在独立路由,映射到其它路由或组件内状态。

| Route | Purpose | Current Experience | Problems(标签) | Recommended Fix | Regression Risk |
|---|---|---|---|---|---|
| / | 首页 Landing | Hero(东方观命·西方观星)+ 双入口卡 + 5 方法卡 + 5 步「工作方式」+ 免责声明;导航/页脚齐全 | 无独立「方法大厅」入口词;「五种探索方式」区标题写死"五种"但方法数由 config 驱动(P2) | 标题改为动态计数;Hero 下补一句"这是什么站/能做什么"的一句话副标题(P2) | 低 |
| /east | 东方方法大厅 | MethodHall 复用骨架:Hero + 3 active(八字/六壬/梅花)+ 6 coming-soon + 底部返回/去西方 | 东西入口结构完全对称(同 MethodHall),equality 达标;卡片含"需要/结果包含"新增字段 | 无 | 低 |
| /west | 西方方法大厅 | 同上,theme-western 星空变体;2 active(占星/塔罗)+ 2 coming-soon | theme-western 仅换 surface/focus/seal/mist 4 个变量,视觉差异克制(P2) | 可选强化西方变体差异化(非必须) | 低 |
| /about | 平台说明+使用声明 | 单栏文本,含 #disclaimer 锚点 | Header 当前页全等匹配,/about#disclaimer 不会高亮"关于"(P2) | Header 用 pathname 前缀匹配 | 低 |
| /method/bazi | 八字·四柱(表单→排盘→解读→追问) | **Stage 8-F 参考实现**:TimeZoneSelect、GenerationSteps 阶段加载、4 阅读模式(简洁/标准/深度/学习)、EvidencePanel 三区分(事实/依据/解释)、SuggestedQuestions、interpLoading+重新生成、chatError+aria-live | 出生日期/时间/性别仍用裸 input/select(无 focus-ring、border-border 非 border-strong)(P2);表单无"出生地点"字段而卡片 inputLabel 写"地点时区"(文案不一致)(P2);interpret 失败把错误塞进 summary 而非独立错误态(P2) | 表单字段迁移到 Input/Select;补地点或改 inputLabel;interpret 失败走 ErrorState | 中(动核心切片) |
| /method/liuren | 大六壬(起课→解读→追问) | 旧骨架:裸 input + 城市中文搜索(250ms 防抖下拉)+ 3 深度(简要/标准/深入,无学习)+ 内联"为什么这么说?" + 技术信息折叠 | **无 interpLoading**(生成解读无加载态、按钮不置灰→双击重复 AI 调用/扣 quota)(P1);**无学习模式**(P1);chat 错误伪装成助手回复(§78 已修八字)(P2);天地盘 grid-cols-4 sm:grid-cols-6 手机拥挤(P2) | 复制八字已落地的 interpLoading/4 模式/EvidencePanel/SuggestedQuestions;城市搜索抽象为通用组件 | 中 |
| /method/meihua | 梅花易数(起卦→解读→追问) | 旧骨架:数字/时间双起卦模式 + HexagramLines(div 画爻)+ 3 深度(无学习)+ 内联依据 | 同 liuren:无 interpLoading(P1)、无学习(P1)、chat 错误伪装(P2);六爻用 div 轮廓标动爻,无卦名符号可视化(P2) | 同上;卦象可视化加卦名/八卦符号 | 中 |
| /method/astrology | 西洋占星(星盘→解读→追问) | 中间态:用 Input 组件(较好)+ interpLoading + 3 模式(精简/详细/学习)+ AstrologyWheel SVG + 富"为什么这么说(依据)" | 出生地"仅展示,不参与计算",真实计算要手填经纬度(默认南京)→ 位置 UX 弱(P1);模式标签 concise/detailed/learning 与八字不一致(P2);AstrologyWheel 硬编码紫色/金色等非 token 色(P2);chat 错误伪装(P2) | 接入城市→经纬度地理编码(复用 liuren 城市搜索);统一模式标签;Wheel 颜色改 token | 中 |
| /method/tarot | 塔罗(抽牌→解读→追问) | 最简骨架:牌阵/正逆位选择 + 文本牌面(无牌面插画)+ 解读 + 追问 | **无主题/无深度选择**(interpret 硬编码 mode:concise)(P1);**无 interpLoading**(P1);**牌面仅文本无卡图**(任务要求"塔罗卡片可视化"未达标)(P1);依据仅裸 ruleId(无中文标签)(P2);chat 错误伪装(P2) | 补阅读模式+加载态;牌面加 SVG/插画;依据接 ruleId→中文映射 | 中 |
| /method/[slug](未知) | 404 兜底 | generateMetadata 返回 title「未找到方法」+ notFound() 渲染 not-found.tsx | **HTTP 返回 200 而非 404**(实测)+ title 仍为「未找到方法」误导(P2,SEO) | 在 generateMetadata 内对未知 slug 直接 notFound() 或统一返回 404 | 低 |
| Reading 结果 | 无独立路由 | 结果渲染在 /method/[slug] 的 flow==result 客户端状态内;历史打开走 /method/[slug]?reading=[id] | **历史打开只 setResult 不 setInterp → 已保存的 AI 解读不显示,只显示盘面,需重新点「生成解读」(扣 quota)**(P0,见 §7) | 历史打开时同步 setInterp(result.interpretation) | 低 |
| Chat | 无独立路由 | 追问内嵌在各方法结果页 /api/readings/[method]/[id]/chat,同 readingId 上下文 | 建议追问仅八字(SuggestedQuestions);其余仅 placeholder(P1);错误恢复仅八字 chatError,其余伪装成助手回复(P2) | 四方法统一接入 SuggestedQuestions+chatError | 低 |
| /login | 登录 | 裸 input + Button;错误 text-text-danger(非法类名,无颜色) | 错误文案无色(不可见)(P2);裸 input 无 focus-ring(P2);无「忘记密码」(P2) | 错误类改 text-danger;迁移 Input 组件 | 低 |
| /register | 注册 | 同 login,密码 8-128 提示 | 同上(text-text-danger、focus-ring) | 同上 | 低 |
| /account | 账户中心 | 客户端拉 /api/auth/me;未登录显示登录/注册;登录后显示邮箱+历史/收藏(+管理员运营监控)+退出 | **不链接 /account/usage、/account/billing、/pricing**(孤儿页)(P1);初始 SSR 闪"加载中…"(无骨架)(P2) | 账户中心补使用情况/账单入口;SSR 取鉴权态 | 低 |
| /account/history | 历史记录 | ReadingList 复用 | 空态为纯文本(未用 EmptyState)(P2);无筛选(方法/时间)(P1);删除用 window.confirm(非 Dialog)(P2);删除 hover 用 text-text-danger(非法)(P2) | 空态接 EmptyState;加筛选;删除接 Dialog | 低 |
| /account/favorites | 我的收藏 | 同上 favoritesOnly=true | 同上 | 同上 | 低 |
| /account/usage | 使用情况 | 计划/今日额度/Credits/明细 | 无导航入口(孤儿页)(P1);Credits 与支付冻结说明清晰(合规) | 账户中心加链接 | 低 |
| /account/billing | 账单与订单 | 计划/会员到期/Credits/订单列表 | 无导航入口(孤儿页)(P1);订单状态英文状态码兜底 | 账户中心加链接 | 低 |
| /pricing | 购买(目录) | 目录展示 SKU/价格/权益 + "支付功能当前未启用(测试环境)" | 有"购买"标题与 ¥ 价格但**无购买按钮**(纯目录)→ 冻结合规但页面语义含糊(P2);无导航入口(P1) | 冻结期可改标题为"计划说明"并弱化价格,或加"支付未开放"横幅 | 低 |
| /admin | 运营监控 | 服务端 requireAdmin;7 个指标区(支付概览/支付运营/商业概览/概览/最近解读/反馈/错误) | **单页指标墙,无统一后台导航**(P1 后台 IA);混用 text-ink/text-white/text-xs/font-mono(P2);入口仅账户页管理员可见 | 拆后台侧栏导航;统一样式 | 低 |
| /admin/payments/review | 人工审核队列 | 状态过滤 chips + 表格 | 无独立后台壳,复用前台 Header(P2);状态 chip 用内联 border 类非 Badge(P2) | 统一后台壳+Badge | 低 |
| /admin/payments/review/[id] | 审核详情+安全动作 | 裸 button(text-white/font-mono/text-xs)+ JSON 直出 | 按钮未用 Button 组件;text-white 非 token(P2);JSON 直出无人类可读摘要(P2) | 动作接 Button;审核信息加关键字段卡片 | 低 |
| /share/[token] | 公开分享(route handler) | 服务端模板字符串渲染 HTML;无 React 页面 | **独立内联灰色调(#1f2937/#faf7f2/#e5e7eb 等)非 token,视觉与主站割裂**(P1);**无页头/页脚/返回首页链接**(有效分享页是死胡同)(P1);无盘面/依据,仅摘要+专题(P2);无效/撤销→404(正确) | 分享页改 React 页面复用 Header/Footer;补返回链接;补盘面快照 | 中 |
| 404 | not-found.tsx | 统一 404 页(Button 返回首页) | 分享页 route 另有一套内联 404(两套 404)(P2);未知方法 slug 走 200 非 404(见上) | 统一 404 | 低 |
| loading.tsx / error.tsx | 路由级加载/错误边界 | LoadingState / ErrorState | 加载仅 spinner+单文案(方法页已用 GenerationSteps 改善,路由级仍旧)(P2) | 路由级 loading 加阶段化 | 低 |
| /dev/design-system | 设计系统预览 | 展示全部 UI 组件 | 公开可访问(无鉴权/仅 dev),生产应隐藏(P2) | 生产构建移除或加环境守卫 | 低 |
| /explore、/learn、/culture、/account/settings、/readings/[id] | — | **not found**(方法大厅= /east+/west;学习/文化无独立页) | 缺失"学习/文化"内容入口(规划外,P2) | 如需内容营销可后置 | 低 |

---

## 3. 8-F 标准逐项差距(compact)

- first-visit clarity:达标(Home 标题/副标题/CTA 清晰);唯一缺口是"五种探索方式"写死数字。
- east/west entry equality:达标(同 MethodHall 骨架,文案对称)。
- method differentiation:已改进——MethodGrid 卡片新增"需要:/结果包含:"(methods.ts inputLabel/resultContains);但详情页本身未复述 inputLabel/resultContains,且 bazi inputLabel 写"地点时区"而表单无地点字段。
- form quality:不一致——仅 astrology 用 Input 组件;bazi/liuren/meihua/tarot/login/register 用裸 input(无 focus-ring/无错误态/无 h-10);BirthInputForm(带校验的复用表单)零引用,死代码。
- loading/generation:仅 bazi 有 GenerationSteps(阶段化、无假百分比)+ interpLoading;liuren/meihua/tarot 生成解读无任何加载反馈且按钮不置灰。
- result readability:AI 摘要为裸 p 文本墙风险(astrology 用 whitespace-pre-line 更好);Fact/Evidence/Interpretation 三区分仅 bazi(EvidencePanel 折叠)、liuren/meihua(内联)、astrology(富列表)、tarot(裸 ruleId)。
- reading modes(§59-§64):仅 bazi 完整(简洁/标准/深度/学习);astrology 3 档(精简/详细/学习,标签不一致);liuren/meihua 3 档(无学习);tarot 0 档(硬编码 concise)。
- chart visualization:bazi 四柱=文本盒(无五行色);liuren 天地盘/四课/三传=文本盒;meihua 卦=div 画爻;astrology wheel=SVG(硬编码色);tarot 卡片=纯文本无卡图(最弱)。
- chat:同 readingId 上下文 ✓;建议追问仅 bazi;错误恢复仅 bazi(chatError),其余把错误伪装成助手回复。
- history/favorites/share:历史/收藏空态纯文本、无筛选、window.confirm 删除;share 视觉割裂+无返回链接+丢失盘面。
- user center:account 未链接 usage/billing/pricing(孤儿页)。
- admin IA:单页指标墙,无统一后台导航/侧栏。
- mobile:liuren 天地盘 grid-cols-4、bazi 五行 grid-cols-5 手机拥挤;astrology 表有 overflow-x-auto(好);无 safe-area 内边距。
- accessibility:有 skip-link、Tabs/Dialog 有 ARIA(但生产未用);裸 input 无 focus-visible ring(4 方法页+login/register);text-text-danger 非法类使错误文案无色;bazi chat 有 aria-live 其余无。
- performance:零图片、系统字体(好);客户端组件约 14 个;5 个方法页约 230-420 行近乎重复的 form/interpret/chat 逻辑(维护负担);interpret 双击重复 AI 调用风险(liuren/meihua/tarot)。
- empty/error/offline:404/error 边界有;网络错误有 catch;空态为纯文本未用 EmptyState;429/403/500 无专门用户态(靠 ErrorState 兜底)。
- copy consistency:CTA 排盘/起课/起卦/抽牌(中文)vs astrology「生成 Natal Chart/计算星盘」(英文)不一致;无统一术语表;品牌 voice 达标(0 禁用词)。
- payment-freeze compliance:达标——无任何普通用户可见购买/支付 CTA;/pricing 仅目录无按钮且显示"未启用",/account/usage 注明"不支持真钱充值"。

---

## 4. A. 设计系统清单(Design System Inventory)

### 4.1 颜色 token(定义于 packages/ui/src/tokens/tokens.css)
- 基础品牌:paper / ink / ink-soft / mist / mist-deep / seal / jade / jade-deep
- 西方变体:midnight / star-silver / muted-gold
- 语义:surface / surface-raised / border / border-strong / text-primary / text-secondary / text-muted / text-on-accent / focus / danger / success
- 水墨扩展:paper-deep / ink-wash-1..4 / seal-deep / gold-soft
- app 页实际使用(grep 计数):text-seal×5、bg-seal×10、ink×5、paper×7、midnight×2、muted-gold×3、star-silver×2、seal-deep×1;jade/jade-deep、success、ink-soft、mist-deep、paper-deep、ink-wash-1..4、gold-soft 在页面层 0 使用(仅 token 定义/装饰层使用)。
- 违规硬编码:①AstrologyWheel.tsx:rgba(94,53,177,…)紫、#d8c9a3、#6b5b3e、#b8a47a、#8a7654、#c0392b、#2c3e50、#fdf6e3、#94a3b8、#1e293b(非 token,且紫色不在西方调色板);②share/[token]/route.ts:#1f2937/#faf7f2/#e5e7eb/#9a3412/#6b7280/#4b5563;③admin review [id]:text-white;④manifest.ts:theme_color #1f2937、background #faf7f2。

### 4.2 排版
- 字体:系统字体栈(--font-sans/--font-serif/--font-display/--font-mono,零网络依赖)。
- 使用计数:font-serif×126、font-mono×3(admin 技术信息)、font-sans 默认。
- 字号工具类:text-display/display-sm/heading/heading-sm/body-lg/body/body-sm/caption/label 共 391 处,分布正常;标题统一 font-serif,正文默认 sans。

### 4.3 圆角/间距/阴影
- rounded-* 共 146 处;使用到的档位:rounded-sm/md/lg/xl/2xl/full + rounded-[3px](focus ring)。
- 不一致:Button sm=rounded-md 而 md/lg=rounded-lg;卡片/ink-panel=rounded-xl;裸 input=rounded-lg;EvidencePanel=rounded-xl。
- 间距:SPACING_SCALE 0.5~32 全量映射,页面多用 tailwind 默认间距(gap-2/3/4/5、p-5/6),自定义 --space-* 变量页面层基本未用。
- 阴影:shadow-sm/md/lg + focus-ring token;Card/MethodCard 用 shadow-sm、hover:shadow-md。

### 4.4 动效/动画
- token:motion-fast/base/slow/ambient + ease-ink/star/brush;keyframes:ink-drift、brush-in、fade-up。
- 实际 animate-* 仅 3 处:animate-ink-drift(背景)、animate-fade-up(Hero 标题)、animate-spin(LoadingState/GenerationSteps)。
- prefers-reduced-motion:已在 tokens.css(时长归零)+ globals.css(动画 0.01ms)双重处理。

### 4.5 图标
- 无 lucide/react-icons 依赖;全部用 Unicode/emoji:⚠(警告)、◈(依据面板)、·(圆点)、← →(按钮箭头)、命/东/西(单字徽标)、☉☽☿♀♂♃♄♅♆♇(占星行星符号,SVG 内)。
- 结论:图标策略是"零依赖 Unicode",风格统一但无统一图标组件。

### 4.6 明显不一致
1. 按钮多套:Button 组件(4 variant)vs 主题/深度 toggle(rounded-full bg-seal)vs SuggestedQuestions pill vs admin review 裸 button vs ReadingList 文本删除按钮。
2. 表单两套:Input/Select/Textarea(带 label/error/hint/focus-ring)vs 页面裸 input(无 focus-ring/error)。
3. 分享页独立配色体系(灰阶)与主站水墨割裂。
4. AstrologyWheel 硬编码色。

---

## 5. B. 路由与组件地图(Route & Component Map)

### 5.1 App 路由(17 page + 1 route handler)
| 路径 | 文件 | 说明 |
|---|---|---|
| / | app/page.tsx | 首页 Landing |
| /east | app/east/page.tsx | 东方方法大厅 |
| /west | app/west/page.tsx | 西方方法大厅 |
| /about | app/about/page.tsx | 关于+使用声明 |
| /method/[slug] | app/method/[slug]/page.tsx | 方法详情(按 slug 分发到 5 个 ReadingPage 组件) |
| /login | app/login/page.tsx | 登录(client) |
| /register | app/register/page.tsx | 注册(client) |
| /account | app/account/page.tsx | 账户中心(client) |
| /account/history | app/account/history/page.tsx | 历史(复用 ReadingList) |
| /account/favorites | app/account/favorites/page.tsx | 收藏(复用 ReadingList) |
| /account/usage | app/account/usage/page.tsx | 使用情况(server) |
| /account/billing | app/account/billing/page.tsx | 账单订单(server) |
| /pricing | app/pricing/page.tsx | 购买目录(server) |
| /admin | app/admin/page.tsx | 运营监控(server) |
| /admin/payments/review | app/admin/payments/review/page.tsx | 人工审核队列(server) |
| /admin/payments/review/[id] | app/admin/payments/review/[id]/page.tsx | 审核详情+动作(client) |
| /dev/design-system | app/dev/design-system/page.tsx | 设计系统预览 |
| /share/[token] | app/share/[token]/route.ts | 公开分享(route handler,非 React 页) |
| 全局 | not-found.tsx / loading.tsx / error.tsx | 404 / 路由加载 / 错误边界 |

### 5.2 共享组件(apps/web/src/components)
- shell/Header.tsx:站点头(Logo"命"+导航+账户入口);shell/Footer.tsx:页脚。
- PageHero.tsx / SectionHeading.tsx:首屏与区块标题;MethodHall.tsx:双大厅骨架;MethodGrid.tsx:方法卡网格(含 inputLabel/resultContains);MethodStatusBadge.tsx:状态徽标。
- decor/InkWashBackground.tsx:水墨/星野背景(纯 CSS/SVG)。
- forms/BirthInputForm.tsx:死代码(0 引用);forms/TimeZoneSelect.tsx:时区选择(Stage 8-F,仅 bazi 用)。
- reading/EvidencePanel.tsx(Stage 8-F,仅 bazi)、reading/SuggestedQuestions.tsx(Stage 8-F,仅 bazi)、reading/InterpretationTabs.tsx(死代码)、reading/MockNotice.tsx(死代码)。
- bazi/BaziReadingPage.tsx(Stage 8-F 参考)、liuren/LiurenReadingPage.tsx、meihua/MeihuaReadingPage.tsx、astrology/AstrologyReadingPage.tsx、tarot/TarotReadingPage.tsx、astrology/AstrologyWheel.tsx(SVG 星盘)、astrology/AstrologyMethodPage.tsx(死代码,0 引用)。
- app/account/ReadingList.tsx:历史/收藏列表(client)。

### 5.3 UI 包(packages/ui)
- Button / Card / Container / Section / Badge / Input / Select / Textarea / Tabs / Dialog / Navigation / Footer / MethodCard / LoadingState / EmptyState / ErrorState / GenerationSteps(Stage 8-F 新增)+ tokens + cn。
- 生产实际使用:Button、Container、Section、Navigation、Footer、MethodCard、LoadingState、ErrorState、Badge、Input(仅 astrology)、GenerationSteps(仅 bazi)。
- 未在生产使用(仅 dev/design-system 或死代码):Card、Select、Textarea、Tabs、Dialog、EmptyState、MethodCard 的 status 内建徽标路径。

### 5.4 API 路由(62 个,概览)
- readings(5 方法 × 增/查/删/interpret/chat)+ 通用 [id]/favorite|share|feedback + auth(login/register/logout/me)+ account(readings/usage/billing/orders)+ admin(overview/commercial/payments×N)+ calculators(bazi/astrology)+ locations/china + payments(checkout/webhook/alipay)+ health + analytics/track + knowledge/bazi/context。

---

## 6. C. 问题清单(P0 → P1 → P2)

### 6.1 P0(1 项)
1. **历史记录「打开」丢失已保存的 AI 解读**(bazi/liuren/meihua/tarot)。证据:BaziReadingPage.tsx(及 liuren/meihua/tarot 同构)历史打开 useEffect 只 setResult(data)+setFlow(result),渲染读独立 interp 状态(未 setInterp(result.interpretation)),导致 ?reading=[id] 打开仅见盘面、不见已生成解读,需重新「生成解读」再扣 quota——与 §44「历史快照不重新计算/成本保护」意图冲突。修复:历史打开时同步 setInterp(data.interpretation)(并保留 mode/topic)。风险:低。

### 6.2 P1(高优先)
1. liuren/meihua/tarot 生成解读无加载态、按钮不置灰:双击会重复 POST /interpret(重复 AI 调用扣 quota),且 10-30s 内零反馈。修复:复制 bazi 的 interpLoading+GenerationSteps。
2. 阅读模式(§59-§64)未普及:仅 bazi 有 简洁/标准/深度/学习 4 档;astrology 3 档标签不一致;liuren/meihua 无学习;tarot 无任何模式。修复:统一 4 档 + 术语表。
3. tarot 牌面无卡图(纯文本 cardId),不满足"塔罗卡片可视化"。修复:SVG 牌面或牌名+关键词卡。
4. 位置 UX 弱:astrology 需手填经纬度(出生地仅展示)、bazi 无地点字段;仅 liuren 有城市搜索。修复:抽城市→坐标通用组件复用。
5. 孤儿页:/pricing、/account/usage、/account/billing 无任何导航入口;账户中心不链接。修复:账户中心+Header 补入口。
6. 分享页视觉割裂+无返回链接:share/[token]/route.ts 内联灰阶样式、无 Header/Footer、有效分享页无「返回首页」。修复:改 React 页复用 shell。
7. 历史/收藏无筛选;空态纯文本。修复:方法/时间筛选 + EmptyState。
8. 后台 IA:单页指标墙,无统一后台导航/侧栏。

### 6.3 P2(低优先)
1. text-text-danger 非法 Tailwind 类(login/register 错误、ReadingList 删除 hover)使错误/删除文案无色。改 text-danger。
2. 裸 input 无 focus-visible ring(4 方法页 + login/register),键盘焦点不可见。
3. 表单双轨:Input/Select/Textarea 组件 vs 裸 input;BirthInputForm/InterpretationTabs/MockNotice/AstrologyMethodPage 为死代码(0 引用),建议删除或接入。
4. AstrologyWheel / 分享页 / manifest / admin review 硬编码非 token 颜色(text-white、紫色、灰阶)。
5. /method/unknown-slug 返回 200 非 404,title「未找到方法」误导(SEO)。
6. astrology 模式标签 concise/detailed/learning 与八字 简洁/标准/深度/学习 不一致;astrology CTA「生成 Natal Chart/计算星盘」与其它中文 CTA 不一致。
7. chat 错误在 liuren/meihua/tarot/astrology 被伪装成助手回复(§78 要求独立错误态)。
8. tarot 依据仅裸 ruleId(无中文映射);建议追问仅 bazi。
9. liuren 天地盘 grid-cols-4、bazi 五行 grid-cols-5 手机拥挤;无 safe-area 内边距。
10. /dev/design-system 公开可访问;两套 404(not-found.tsx vs share 内联);删除用 window.confirm;Header 全等匹配导致锚点导航不高亮;Home「五种探索方式」写死数字;account 初始闪"加载中…"。

---

## 7. 站点运行与抓取记录

- 运行:127.0.0.1:3199 已有服务(非本次启动;本次尝试启动 custom-server.mjs 时 EADDRINUSE,直接复用既有服务)。infra:embedded-pg(start 成功)+ pg-schema-bootstrap(68 statements,全 PASS)。
- 抓取(Invoke-WebRequest,仅 GET,无 AI 调用):
  - 200:/、/east、/west、/about、/method/{bazi,liuren,meihua,astrology,tarot}、/login、/register、/account、/account/history、/account/favorites、/account/usage、/account/billing、/pricing、/admin、/admin/payments/review、/dev/design-system、/sitemap.xml、/robots.txt、/manifest.webmanifest。
  - 404:/share/does-not-exist、/nonexistent-xyz。
  - 异常:/method/unknown-slug 返回 200(应 404);title「未找到方法」。
  - 内容断言:首页「探索东方/西方」CTA ✓;五方法页表单 CTA ✓(排盘/起课/起卦/抽牌/生成 Natal Chart);/pricing 显示「支付功能当前未启用」+「不会自动续费」✓;/account 初始 HTML 无「尚未登录」(client 态,先「加载中…」)。
- 未验证:POST 排盘/解读/追问(避免真实 AI 调用与 quota)。

---

## 8. 实现前必读文件(implementation-critical)

1. apps/web/src/components/bazi/BaziReadingPage.tsx —— Stage 8-F 参考实现(4 模式/EvidencePanel/SuggestedQuestions/GenerationSteps/interpLoading/chatError),其它 4 方法对齐目标。
2. apps/web/src/components/{liuren,meihua,astrology,tarot}/*.tsx —— 待对齐的旧骨架(差异即修复清单)。
3. apps/web/src/config/methods.ts —— ProductMethod 单一真源(inputLabel/resultContains/suggestedQuestions/ctaLabel)。
4. apps/web/src/components/reading/EvidencePanel.tsx + SuggestedQuestions.tsx + forms/TimeZoneSelect.tsx —— 待复用到 4 方法的 Stage 8-F 组件。
5. packages/ui/src/components/GenerationSteps.tsx + Input.tsx + EmptyState.tsx + Dialog.tsx —— 待推广的 UI 组件。
6. apps/web/src/app/share/[token]/route.ts —— 分享页重构(视觉/返回链接/盘面)。
7. apps/web/src/app/account/ReadingList.tsx + account/page.tsx —— 历史/收藏/账户中心(孤儿页、空态、text-text-danger)。
8. packages/ui/src/tokens/tokens.css + apps/web/tailwind.config.ts —— 颜色 token 真源(修复 AstrologyWheel/分享页硬编码)。
9. apps/web/src/app/method/[slug]/page.tsx —— 未知 slug 200/404 修复点。
10. apps/web/src/app/admin/page.tsx + admin/payments/review/* —— 后台 IA 重构。
