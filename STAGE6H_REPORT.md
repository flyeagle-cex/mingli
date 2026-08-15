# Stage 6-H Report — Product Exposure + Frontend Integration Acceptance

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE7**

## Stage 6 Engineering / Product Exposure

- Stage 6 Engineering:**COMPLETE**(继承 Stage 6-G);
- Stage 6 Product Exposure:**COMPLETE**(本 Stage);
- Public MVP Methods:**5/5**(Astrology/Bazi/Liuren/Tarot/Meihua);
- Production Methods Showing Coming Soon:**0**;
- Astrology:**FIXED**。

## Baseline(Stage 6-G,§5)

- 29/29 verify 脚本 PASS;lint/typecheck/build PASS。

## Original User-Visible Problems(§2)

### 问题 A — Astrology 页面报错
- **Observed Symptom**:用户从 Western → Astrology 进入并完成 create 后,结果页白屏/报错;API 层 E2E 却全部 PASS(工程测试未覆盖客户端渲染契约)。
- **Root Cause**:Stage 6-C 平台迁移时,POST /api/readings/astrology 的响应字段 `evidence` 由证据数组(Stage 6-B 契约:AstrologyEvidenceItem[])漂移为 `reading.verification`(Record{engine,schema,verificationStatuses})。客户端 `AstrologyReadingPage` 的"为什么这么说"区块执行 `result.evidence.slice(0,12).map(...)` → `TypeError: evidence.slice is not a function` → React 渲染崩溃。
- **Affected Files**:apps/web/src/app/api/readings/astrology/route.ts(漂移源);apps/web/src/components/astrology/AstrologyReadingPage.tsx(消费者)。
- **Before**:create 200 但 evidence 为 object;客户端结果页崩溃。
- **After**:route 在 createReading 后经 `retrieveAstrologyEvidence(kb, chart, features)` 返回真实 evidence 数组(34 items),同时保留 `verification` 独立字段;客户端渲染正常;interpret/chat 正常。
- **Regression Added**:e2e-product-exposure-6h.mjs E2E-06/08/09(astro create evidence 数组断言 + interpret/chat)。
- **Browser Result**:/method/astrology 200,无 fatal,create 200 evidence 数组 34,interpret 200 citation,chat 200。

### 问题 B — 东方入口状态错误
- **Observed Symptom**:Liuren/Meihua 已完成生产链却仍显示"功能探索中";而 Ziwei/Liuyao/Qimen 无 runtime 却标记 active(反向漂移)。
- **Root Cause**:apps/web/src/config/methods.ts 的 `status: 'active' | 'coming-soon'` 双真源漂移:前端配置与 MethodRuntime/API 无一致性 Gate;Stage 6-E/6-G 完成后未同步方法状态。
- **Fix**:methods.ts 升级为 `MethodPublicStatus = 'production' | 'beta' | 'coming-soon' | 'hidden'`;五 MVP → production(含 CTA 文案);Ziwei/Liuyao/Qimen → coming-soon(未实现 runtime);新增 verify-method-exposure.mjs 一致性 Gate(§WP-B)防止再漂移。

### 问题 C — Liuren interpret 500(E2E 实测发现并修复)
- **Observed Symptom**:E2E-08 liuren interpret 500(provider.error→consistency fail);真实模型输出被守卫误判 4 次 FOUR_LESSONS_CONFLICT。
- **Root Cause**:模型以四课 pair 格式书写"第一课戌加申(上克下)"(第 2 支为上神);旧守卫正则只解析单支格式("第N课上神为X"),把下神(戌)误读为上神,与课盘上神(申)冲突。
- **Fix**:packages/interpretation-core/src/liuren/consistency.ts 增加 pair 格式解析(第N课X加Y / X/Y / X→Y,上神=第 2 支),再回退单支格式;库级 retest OK;verify-liuren-production 扩展 18→23(pair 格式回归)。
- **Browser Result**:重建后 server liuren interpret 200(citation trace),chat 200;E2E 32/32。

## Method Availability Audit(WP-A,§6)

| 真源 | 位置 | 6-H 前状态 | 6-H 后状态 |
|------|------|-----------|-----------|
| Frontend 公开状态 | apps/web/src/config/methods.ts | liuren/meihua=coming-soon;ziwei/liuyao/qimen=active(漂移) | 五 MVP=production;其余=coming-soon |
| MethodRuntime | interpretation-core registry | 5 registered | 5 registered(一致) |
| API routes | apps/web/src/app/api/readings/<id>/ | 5 套 | 5 套(一致) |
| 详情页组件 | apps/web/src/components/<id>/ | 5 套 | 5 套(一致) |

## Registry Architecture(WP-I,§29-30)

- methods.ts 为唯一公开 metadata 真源(仅公开信息,无 secrets);
- `PRODUCTION_METHODS`(5)+ `COMING_SOON_METHODS`(8);
- `verify-method-exposure.mjs` 自动 Gate:production ⇒ runtime 注册 + API route 文件 + 页面组件 + /method/[slug] 接线 + 无 coming-soon;反向:coming-soon 不得有 runtime;
- 历史 `ACTIVE_METHODS` 保留为别名(兼容导入)。

## Five-Method Public Matrix(§20)

| Method | Hall | Detail | Create | Result | Interpret | Chat |
|--------|------|--------|--------|--------|-----------|------|
| Astrology | PASS | PASS | PASS | PASS | PASS | PASS |
| Bazi | PASS | PASS | PASS | PASS | PASS | PASS |
| Liuren | PASS | PASS | PASS | PASS | PASS | PASS |
| Tarot | PASS | PASS | PASS | PASS | PASS | PASS |
| Meihua | PASS | PASS | PASS | PASS | PASS | PASS |

(Hall/Detail/Create/Result 由 e2e-product-exposure-6h.mjs 断言;Interpret/Chat 为真实 DeepSeek 调用)

## Browser E2E(§21-25,HTTP 级)

- e2e-product-exposure-6h.mjs:32 checks PASS;覆盖 Browser E2E-01..15(Home→East/West;五方法详情页无 coming-soon/CTA 可见/create/GET;五方法 interpret+chat 真实 DeepSeek;五 production 状态/runtime/API;无 production coming-soon;invalid input 400;high-lat 422 明确提示);
- **沙箱限制说明**:Playwright 未安装且沙箱无网络安装,浏览器级验收以真实 server + SSR HTML + 真实 API 流程等价覆盖(§54 允许 browser QA 无法完全自动化)。

## Network/API Results(§25)

- Astrology create 修复前:200(API 层)但 evidence 契约错误 → 客户端崩溃;修复后:evidence 数组 34 items;
- 五方法 create/get/delete 全部 200;interpret/chat 全部 200;
- invalid input 400 结构化;high-lat 422 "该纬度下 Placidus 宫位无法计算。";
- 无 404/405/500。

## Error UX(§32/§33)

- 五方法 create/interpret/chat 均有 loading 状态与结构化错误展示;
- high-lat 前端显示明确宫位系统提示(非 Unknown error);
- 无白屏路径(astrology evidence 崩溃已修复)。

## Method Exposure Gate(§9/WP-B)

- verify-method-exposure.mjs 8/8 PASS;verify-stage6-product-gate.mjs 3/3 PASS(静态 gate + 五方法页面/流程)。

## Old Stage 6 Regression(§40/§48)

- Astrology/Bazi/Liuren/Tarot/Meihua 全部 verify 脚本 PASS(31 个脚本:29 原有 + 2 新增);five-method gate PASS;
- 新增:verify-method-exposure(8 checks)+ verify-stage6-product-gate(3 checks);verify-liuren-production 扩展 18→23;
- lint/typecheck/build/git diff --check PASS;web tsc --noEmit exit 0。

## Files Changed

### Modified
- apps/web/src/config/methods.ts(公开状态升级:MethodPublicStatus + 五 production + CTA 文案);
- apps/web/src/config/methods.test.ts、methods.type-test.ts(新口径:production=5,liuren/meihua production,ziwei/liuyao/qimen coming-soon);
- apps/web/src/components/MethodGrid.tsx、MethodStatusBadge.tsx(publicStatus 驱动;production→立即体验);
- apps/web/src/app/method/[slug]/page.tsx(publicStatus 判定);
- apps/web/src/app/east/page.tsx(东方三大体系);
- apps/web/src/app/api/readings/astrology/route.ts(evidence 数组修复 + verification 独立字段);
- apps/web/src/app/api/readings/{bazi,liuren,tarot,meihua}/route.ts(errorResponse 去导出,修复 Next 15 生成类型);
- apps/web/src/components/{bazi,liuren,meihua,tarot}/*ReadingPage.tsx(非法 Button variant outline→ghost);
- packages/interpretation-core/src/liuren/consistency.ts(四课 pair 格式解析:第N课X加Y / X/Y / X→Y,上神=第 2 支;修复真实模型输出 FOUR_LESSONS_CONFLICT 误报,见问题 C);
- scripts/verify-liuren-production.mjs(回归扩展 18→23:pair 格式四课回归);
- scripts/verify-stage6-product-gate.mjs(spawn stdio inherit:沙箱 pipe 捕获 EPERM 兼容);

### Added
- scripts/verify-method-exposure.mjs(Method Exposure Consistency Gate);
- scripts/verify-stage6-product-gate.mjs(Stage 6 Public Product Gate);
- scripts/e2e-product-exposure-6h.mjs(Browser 级 E2E-01..15);
- stage6h_product_exposure_report.json、STAGE6H_REPORT.md、stage6h_summary.json。

## Platform Core Changes(§47)

- packages/interpretation-core/src/platform/:**0 modifications**(git status 干净)。

## Warnings(§54)

1. Playwright 未安装且沙箱无网络,浏览器验收以 HTTP 级等价覆盖(手工浏览器 QA 无法完全自动化);
2. AstrologyMethodPage.tsx 为历史遗留组件(引用旧 /api/calculators 端点,未被任何路由使用;建议 Stage 7 清理);
3. Knowledge 仍为 MVP;无账户/会员/Redis/生产 DB/load test(Stage 7)。

## Known Issues

- 无已知阻断性缺陷;Astrology 崩溃根因(evidence 契约漂移)已修复并回归。

## Git State

- 分支 stage6h-product-exposure;annotated tag:stage6h-product-exposure;main 未动;working tree clean。

## Recommended Next Stage

- Stage 7:平台增强(账户/持久化 DB/多实例限流/分析)或生产部署准备,等待下一条明确指令。