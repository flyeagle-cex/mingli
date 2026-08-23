# Stage 8-F — Completion Report

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE8G**
(视觉回归/跨浏览器/axe 自动扫描 = NOT_RUN / BLOCKED_BY_ENVIRONMENT:无浏览器环境,已以 HTTP 行为 + HTML/CSS 静态断言 + 人工检查覆盖;个别方法学习条目缺失 = CONTENT_REQUIRED 且页面显式标注 —— 均无核心体验 P0,§176/§177。)

## Git State

- branch:stage8f-website-experience-polish(自 stage8e-payment-operations d936c76 创建)
- commit:1f7287b
- tag:stage8f-website-experience-polish(annotated)
- base:stage8e-payment-operations @ d936c76(tag stage8e-payment-operations)
- main:7f817c3(untouched)
- working tree:clean(提交后)

## Baseline

Stage8E:d936c76(支付运营层,冻结为依赖);5 Methods:Bazi/Liuren/Meihua/Astrology/Tarot 全 PASS;Payment:PAYMENT_ENABLED=false 冻结(基础设施/订单/退款/会员/账本保留);Economy:免费额度口径。

## UX Audit

P0:1(历史「打开」丢失已保存 AI 解读 → 5 方法页全部修复 setInterp 恢复,历史重开不重新生成/不烧额度)+ 未知方法 slug 200→真 404(dynamicParams=false+generateStaticParams)。
P1(已修):liuren/meihua/tarot 解读无加载态/双击重复 AI → interpLoading;阅读模式未普及 → 5 方法页统一(简洁/标准/深度/学习,按 API 档位);塔罗纯文本牌面 → CSS 牌面卡;孤儿页 → usage 从账户中心可达(定价/账单按冻结策略刻意隐藏);分享页割裂+死胡同 → token 色对齐 + 品牌页脚 + 返回链接;后台无分区导航 → 顶部分区锚点导航。
P2(已修):text-text-danger 非法类 → text-danger;AstrologyWheel/分享页/审核按钮硬编码色 → token;Button 圆角统一;登录/注册错误 role=alert;首页「五种」写死 → 动态计数;/dev/design-system noindex。
P2(遗留,记录):bazi/astrology 位置输入仍为高级经纬度(未接城市地理编码);历史页无方法筛选(轻量保留);/dev/design-system 生产可见但已 noindex。

## Design System

colors:硬编码清零(SVG 盘面 → var(--color-*),分享页 → token 同值字面色),30 token 单一真源;typography:系统字体栈(零下载),font-serif 标题/scale 类 391 处;spacing/radius:Button 全档 rounded-lg、panel rounded-xl、pill rounded-full;components:新增 GenerationSteps/EvidencePanel/SuggestedQuestions/TimeZoneSelect(纯展示);motion:仅 ink-drift/fade-up/spin,reduced-motion 双重处理。

## Information Architecture

global navigation:Logo → 首页/东方/西方/文化(/learn)/关于 + 账户;east:3 production + 6 coming-soon(aria-disabled);west:2 + 2;account:我的探索空间(SSR:额度/最近/收藏/操作);admin:单页 + 分区快速导航 + 审核独立页。

## Homepage

Hero(东方观命·西方观星 + 双 CTA)→ 东西双入口(等重)→ N 种探索方式(动态计数,含 需要/结果包含)→ 信任说明 5 步 → 文化学习 3 卡 → 克制免责。5 秒定位 ✓;无支付/充值干扰 ✓。

## Method Hall

东/西大厅对称;卡片 = tagline + 适合 + 需要 + 结果包含 + 状态徽标;coming-soon 不可误触。

## Method Pages

Bazi:TimeZoneSelect/GenerationSteps/4 模式/EvidencePanel/SuggestedQuestions/interpLoading/chat 错误保留(参考实现);Liuren:同 + 中文城市输入保留;Meihua:同 + 起卦模式保留;Astrology:同(精简/详细/学习)+ SVG 星盘 token 化;Tarot:同(简要/详细/学习)+ CSS 牌面卡(位置/牌名/大阿卡纳徽标/正逆位)。

## Input UX

label/helper/placeholder 齐全;时区 = 常见下拉 + 高级 IANA(不再裸输);可选问题明确「不填也可」;城市输入未退化;CTA 中文明确(排盘/起课/起卦/星盘/抽牌)。

## Loading UX

GenerationSteps 阶段化(校验→盘面→结构;解读=检索依据→生成→整理),无假百分比;8s 慢请求提示;interpLoading/chatSending 防双击重复 AI。

## Reading Result

summary:核心摘要分节卡(四柱/日主/五行/十神/月令/验证徽标);chart:方法各自盘面呈现(8-F 塔罗牌卡升级);key structures:保留;interpretation:分节 + limitations;evidence:EvidencePanel(事实/依据/解释三层,人类可读,默认折叠);explain-why:为什么这么说 ✓。

## Reading Modes

simple(简洁)/deep(标准/深度)/learning(学习)统一露出;切换不重排盘;重新生成 = 显式点击 + 8-C 计量;历史重开恢复已保存解读。

## Chat

同 readingId 上下文 + 「基于本次盘面」说明;建议追问(模板,点击只填充);失败独立错误行 + 保留历史可重试;aria-live。

## History / Favorite / Share

历史/收藏:EmptyState 空态、快照语义说明、打开不重新生成;Share:token 色对齐 + 品牌页脚 + 返回链接 + 隐私(不含邮箱,实测)。

## User Center

/account SSR 我的探索空间:免费额度(今日解读/追问)+ 最近探索 5 + 收藏计数 + 账户操作;支付冻结说明;usage 可达。

## Learning / Cultural Content

/learn 数据驱动:服务端扫描 knowledge 条目(reviewed/verified 徽标,按 topic 分组),零编造;缺失方向 CONTENT_REQUIRED;链接至学习阅读模式。

## Admin

分区快速导航(支付概览/支付运营/商业概览/最近解读/反馈/错误);支付状态 TEST MODE 标注;审核队列/详情保持 8-E 契约。

## Mobile QA

Home/East/West/5 方法页/Result/Chat/Account/History/Favorites/Share/Login:HTTP 移动 UA 全 200;静态无 ≥1000px 固定宽度;响应式 grid/flex;375px 像素级视觉断言 NOT_RUN(无浏览器,如实)。

## Accessibility

keyboard:focus-visible ring 全组件;focus:skip-link + 语义 heading;labels:表单 label 齐全;contrast:ink/paper ≥4.5:1;reduced motion:tokens+globals 双重;color not sole signal:错误=文本+图标+边框;aria:live/alert/status 齐备。

## Performance

bundle:生产构建 8.9s PASS,方法页按路由分块;images:零位图(纯 CSS/SVG 装饰);client components:未扩散(账户页反转为 SSR);duplicate requests:重复 GET/历史重开 usage 计数不变(实测);AI calls:无意外调用(建议追问只填充、模式切换不自动生成)。

## Payment Freeze

PAYMENT_ENABLED:false;checkout visibility:普通用户导航无 /pricing、无购买 CTA、结账 API PAYMENT_DISABLED;payment regression:基础设施保留、admin 运营 403 基线不变、8-E 全量回归 PASS。

## Regression

Bazi/Liuren/Meihua/Astrology/Tarot:verify-stage8f Flow A-D 实测 + 5 方法页源码断言;Fact Contract/Guard/Evidence:verify-stage8c/d/e 全 PASS(见 Tests);Auth/History/Favorite/Share/Feedback/Admin:verify-stage8f 12-13 + 8-D 回归 PASS;PostgreSQL:8-B 回归 PASS;Economy:8-C 22/22;Payment:8-D 20/0 + 8-E 44/0(核心回归)。

## Tests

lint:0;typecheck:0;unit/integration:50 脚本全量回归 FAILED_COUNT 0(见下);stage8f:PASS 34/FAIL 0;e2e:Flow A-E(真实 DeepSeek interpret+chat 各 1 次);build:PASS;diff-check:PASS;secret scan:0。

## Warnings

- 自动视觉回归 / WebKit / Firefox 截图:NOT_RUN(无浏览器)。
- axe 无障碍自动扫描:BLOCKED_BY_ENVIRONMENT(语义/label/aria 静态断言 + 人工检查代替)。
- 个别方法学习条目未整理:/learn 标 CONTENT_REQUIRED。
- 位置地理编码(出生地→经纬度)未接入,astrology 保持高级经纬度输入。

## Known Issues

- 5 个方法页存在近似重复的 form/interpret/chat 逻辑(维护负担,非正确性缺陷)。
- /dev/design-system 生产构建可见(已 noindex)。
- 历史页无方法/时间筛选(轻量保留)。

## Files Changed

见 git 提交;重点:apps/web/src/app/{page,learn,account,account/ReadingList,method/[slug],pricing,account/billing,admin,admin/payments/review/[id],share/[token],login,register,dev/design-system}/**、apps/web/src/components/{bazi,liuren,meihua,astrology,tarot,reading,forms,shell,MethodGrid,PageHero}/**、apps/web/src/config/methods.ts、apps/web/src/server/knowledge-index.ts、packages/ui/src/{components/GenerationSteps,components/Button,index.ts}、scripts/verify-stage8f.mjs、docs/stage8f/*(10)、docs/decisions/ADR-034~037、PROJECT_STATE.md、CHANGELOG.md、.env.example(未改)。

## ADRs

ADR-034(设计系统收敛)/ ADR-035(阅读模式展示)/ ADR-036(支付冻结 UX)/ ADR-037(Admin IA)。

## Next Recommended Stage

Stage 8-G — Content, SEO & Launch QA(需下一条明确指令;本阶段不自动开始)。
