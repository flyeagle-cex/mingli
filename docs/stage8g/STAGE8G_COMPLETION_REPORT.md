# Stage 8-G — Completion Report

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE8H**(PUBLIC_BETA_READINESS:READY_WITH_EXTERNAL_BLOCKERS —— Redis 真实服务、WebKit/Lighthouse 工具链、正式法务审核为外部待办;本地/数据库可验证的核心正确性全部通过,无 P0 Launch blocker。)

## Git State

- branch:stage8g-content-seo-launch-qa(自 stage8f-website-experience-polish 5435296 创建)
- commit:199bfff
- tag:stage8g-content-seo-launch-qa(annotated)
- base:stage8f-website-experience-polish @ 5435296
- main:7f817c3(untouched)
- working tree:clean(提交后)

## Baseline

Stage 8-F:5435296(PASS_WITH_WARNINGS;verify-stage8f 34/0);5 Methods:全 PASS;Payment:PAYMENT_ENABLED=false 冻结(基础设施保留);Economy:免费额度口径(plans 表 FREE 计划)。

## Content Audit

existing:256 个可展示知识条目(243 verified + 13 reviewed,draft 排除;仓库 md 总数 263 含 README/SOURCES);added:学习中心架构(/learn 重写为学习中心 + 5 方法 hub + 256 概念页 + 术语表);reviewed:全部来源 verified/reviewed(Status 徽标;draft 排除);content gaps:见 STAGE8G_CONTENT_GAPS.md(如六壬「旬空」等推荐主题需逐条核验,UI 标 CONTENT_REQUIRED)。

## Content Architecture

learning hub:/learn(5 方法卡 + 术语表);east:/learn/bazi·liuren·meihua;west:/learn/astrology·tarot;glossary:/learn/glossary;internal linking:Home→Learn→Method Hub→Concept→Tool CTA + 相关概念(§26/§27 自然链接,无链接堆砌);concept page = 标题/一句话理解/核心解释(Summary)/关键概念(tags)/需要注意(Cautions)/在工具中的位置/相关概念/体验 CTA(§21)。

## Method Content

Bazi:75 条(四柱/天干地支/五行/十神/历法/大运等);Liuren:24 条(四课/三传/月将/旬空/课体等);Meihua:25 条(本卦/互卦/变卦/动爻/体用等);Astrology:43 条(ASC/宫位/相位/行星落座等);Tarot:89 条(大/小阿卡纳/正逆位/牌阵/牌意等)。§16-§20 主题覆盖核验见 CONTENT_GAPS。

## SEO Architecture

URLs:stable/lowercase(/method/<slug>、/learn/<method>/<entry-slug>);canonical:metadataBase(APP_URL)+ 每公开页显式 alternates;query 参数(?reading=)仅客户端状态,不产生索引变体;sitemap:仅公开页(含 256 概念页);robots:私密 disallow;metadata:title/description/canonical/robots 全覆盖(表格见 STAGE8G_METADATA.md);OpenGraph:title/description/type 全公开页(og:image 延迟);structured data:WebSite JSON-LD(根布局;无 FAQPage/Review 假 schema)。

## Indexing Policy

public:/ /east /west /about /learn* /method/* /privacy /terms(index);account:/account* noindex;admin:/admin* noindex;readings:私有,永不进 sitemap;share:/share/<token> NOINDEX(meta+头+robots 三层);API:/api/* 不索引。robots ≠ security(授权仍服务端)。

## Bilingual SEO

Chinese:正式语言(zh-CN,locale zh_CN,导航/metadata/CTA 一致);English:无 en locale 路由;canonical:自指向;hreflang:DEFERRED(不假实现,ADR-040)。

## Content Safety

source support:全部来自审校条目(Summary/Cautions 渲染,Rules/Professional 不渲染);unsupported claims:0(违禁文案全仓扫描 0 命中);disclaimer:统一克制文案(首页/footer/方法页/结果/分享页);privacy:/privacy 技术性说明(收集/用途/分享/删除/支付关闭/LEGAL_REVIEW_RECOMMENDED);terms:/terms 信息性草稿(LEGAL_REVIEW_RECOMMENDED);legal review:未执行(如实标注)。

## Mobile QA

Home/East/West/5 方法页/Learn(hub+概念)/Result/Chat/Account/Share/Errors:移动 UA HTTP 全 200 + 无固定宽度类扫描 0;375px 像素级视觉 NOT_RUN(无浏览器,如实)。

## Cross-Browser

Chromium:HTTP 层断言全通过;Firefox/WebKit:NOT_RUN(环境无浏览器,如实)。

## Accessibility

keyboard/focus:focus-visible ring + skip-link(8-F);forms:label/helper 齐全;headings:单一 h1 + 层级;charts:文本事实 + SVG aria-label(星盘);contrast:ink/paper ≥4.5:1;motion:reduced-motion 双重;axe 自动扫描 BLOCKED_BY_ENVIRONMENT。

## Performance

Home/Method/Learn/Result:server-first(概念页 server 组件 + force-dynamic,低 JS);bundle:生产构建 PASS(14-15s);images:零位图;duplicate requests:重复 GET/历史重开 usage 不变(实测);AI calls:无意外调用(建议追问只填充/模式切换显式);Core Web Vitals:NOT_RUN(无 Lighthouse;静态审计记录)。

## Analytics Funnel

Landing/East-West/Method/Reading Start/Form/Calculation/Interpretation/Completion/Evidence/Chat/Favorite/Share:事件白名单 12 项;8-G 接线 7 处(landing/method server-side,form+reading owner,interpretation×5,chat×5,evidence client);隐私 payload(事件+方法,reading 事件无身份);失败非阻断(§75);verify 11b 六事件实测落库。

## Free Beta Configuration

PUBLIC_BETA_ENABLED:显式 env(beta.ts;不靠 NODE_ENV);PAYMENT_ENABLED:false(独立冻结);quota:plans 表 FREE 计划(DB seed 配置);feedback:解读末尾保留 + safety_issue 类型;admin visibility:反馈/安全/错误面板(8-C/8-F 已有)。

## Security QA

private indexing:三层保护(meta/头/robots)实测;IDOR:8-D/8-F 回归 PASS;XSS:分享页转义实测(无 script/onerror);CSP:8-A middleware nonce + 静态头保持;headers:X-Robots-Tag/X-Content-Type-Options/X-Frame-Options 实测;secrets:0(secret scan);share privacy:不含邮箱实测;admin auth:403 基线保持。

## Regression

Bazi/Liuren/Meihua/Astrology/Tarot:全 PASS(全量回归);Calculator/Knowledge/Skill/Fact Contract/Guard/Evidence:全 PASS(truth 脚本批);Auth/History/Favorite/Share/Feedback/Admin:8-F/8-G 回归 PASS;PostgreSQL:8-B 回归 PASS;Economy:8-C 22/22;Payment:8-D 20/0 + 8-E 44/0(冻结但核心回归全 PASS)。

## Tests

lint:0;typecheck:0;unit/integration:52 脚本 FAILED_COUNT 0(见下);stage8f:PASS 34/0;stage8g:PASS 21/0;e2e:Flow A-E + 漏斗(真实 DeepSeek interpret/chat 各 1 次);build:PASS;broken links:0;SEO:verify 01-08/14;diff-check:PASS;secret scan:0。

## External / Environment Tests

Redis:BLOCKED_BY_ENVIRONMENT(继承);Alipay:BLOCKED_BY_EXTERNAL_CREDENTIAL(继承);WebKit:NOT_RUN;Performance tooling:NOT_RUN。

## Warnings

Redis 真实服务验证、WebKit/Firefox 截图、Lighthouse/axe、正式法务审核、og:image、en locale 均为外部/工具链待办;无核心体验 P0。

## Content Requiring Human Review

个别 §16-§20 推荐主题与知识条目的一一对应(见 CONTENT_GAPS);/privacy 与 /terms 法务复核(LEGAL_REVIEW_RECOMMENDED)。

## Known Issues

学习条目原文以规则库口径撰写,概念页只取 Summary/Cautions(其余不展示);概念页 force-dynamic(服务器渲染,未静态化,后续可 generateStaticParams 预渲染)。

## Files Changed

apps/web/src/app/{layout,sitemap,robots,page,east,west,about,privacy,terms,pricing,learn/**,method/[slug],account/**,admin/**}/**;apps/web/src/server/{knowledge-index,beta,owner}.ts;apps/web/src/app/api/readings/{5×interpret,5×chat}/**;apps/web/src/components/{reading/EvidencePanel,shell/Footer}.tsx;apps/web/next.config.ts;.env.example + apps/web/.env.example;scripts/verify-stage8g.mjs;docs/stage8g/*(15);ADR-038~042;PROJECT_STATE/CHANGELOG。平台核心(Calculator/Knowledge/Skill/Economy/Payment)语义零修改。

## ADRs

ADR-038(内容存储)/ 039(SEO URL)/ 040(双语索引)/ 041(Beta 配置)/ 042(分享索引)。

## Launch Checklist Status

见 docs/stage8g/LAUNCH_CHECKLIST.md(Stage 8-G 可验证项全绿;Domain/DNS/HTTPS/生产部署/监控调度 = PENDING_STAGE8H)。

## Next Recommended Stage

Stage 8-H — Free Public Beta & Production Launch(需下一条明确指令;本阶段不自动执行)。
