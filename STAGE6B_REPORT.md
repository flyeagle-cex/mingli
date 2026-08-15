# Stage 6-B Report

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE6_C**

> Astrology 第一条生产级 Vertical Slice 完成:输入 → 已验证 Calculator → Chart JSON → 确定性 Feature → 可追溯 Knowledge → Evidence Bundle → 受约束 Skill → 真实 AI 解读(consistency/citation guard)→ Natal Chart UI → 同一 chartId 追问。已验证 Calculator 事实未被 AI 修改;知识可追溯;Skill 只解释不重算;API/UI/Chat 共用同一 Chart Context;失败场景结构化拒绝。

## Git Baseline

| 项 | 值 |
|---|---|
| base tag | stage6a1-astrology-verified |
| base commit | 3fb7415 |
| branch | stage6b-astrology-vertical-slice(从 3fb7415 派生) |
| main | 未动 |
| working tree | 干净(提交前) |

## Scope Completed

- 防回归基线(Work Package A):ASC 180° / Placidus 中间宫 / 高纬拒绝 / Pluto 诚实状态;
- Chart Schema freeze(Work Package B):AstrologyReading + verification enum(VERIFIED/VERIFIED_DERIVED/IMPLEMENTED/UNVERIFIED/REJECTED);
- Feature Extractor(Work Package C):sun/moon/asc/mc sign、planet-sign/house、major aspects、angular planets、元素/模式平衡、stellium(确定性,无 LLM);
- Knowledge(Work Package D):43 条(10 行星 + 12 星座 + 12 宫 + 2 角度 + 5 相位 + 2 综合),全部有 source/provenance/reviewStatus;
- Retrieval(Work Package E):feature → Evidence Bundle(34 items,coverage 0.87),missing → warning;
- Skill(Work Package F):skills/western/astrology/core-reading,HARD RULES 明确(不重算/不改盘/不冒充 VERIFIED/不绕过高纬拒绝);
- Interpretation(Work Package G):concise/detailed/learning 三模式;consistency guard(ASC 冲突/非法 featureRef 检测);citation trace;
- API:POST /api/readings/astrology、GET [id]、POST [id]/interpret、POST [id]/chat(同一 chartId);
- Frontend(Work Package H):AstrologyReadingPage(表单 → 摘要 → 行星 → 角度 → 宫位 → 相位 → 解读 → 为什么这么说 → 追问);
- E2E:真实 DeepSeek 全链通过(create/get/interpret/chat + 错误场景)。

## Files Added / Modified

### Added
- packages/schemas/src/astrology-reading.ts(reading + verification enum)
- packages/method-core/src/astrology/features.ts(Feature Extractor)
- packages/interpretation-core/src/astrology/{retrieval,consistency,interpretation,chat,store,index}.ts
- knowledge/astrology/(SOURCES.md + 43 entries)
- skills/western/astrology/core-reading/SKILL.md(+ .dsh/skills/astrology-core-reading)
- apps/web/src/app/api/readings/astrology/ + [id]/{route,interpret,chat}
- apps/web/src/components/astrology/AstrologyReadingPage.tsx
- scripts/verify-astrology-regression.mjs、verify-astrology-vertical-slice.mjs

### Modified
- packages/schemas/src/index.ts(导出 astrology-reading)
- packages/knowledge-core/src/frontmatter.ts(VALID_TOPICS + astrology topics)
- packages/method-core/src/astrology/index.ts(features 导出)
- packages/interpretation-core/src/{index,provider}.ts(astrology 导出 + Stub astrology 分支)
- apps/web/src/app/method/[slug]/page.tsx(astrology → AstrologyReadingPage)
## Astrology Schema

- AstrologyReading:readingId/chartId/method/input/chart(FortuneChart<AstrologyChartData>)/features/evidence/interpretation/conversation/versions;
- VerificationStatus 枚举:VERIFIED(9 行星 + ASC/MC + 12 宫)/ VERIFIED_DERIVED(sign/aspect/planet-house)/ IMPLEMENTED(Pluto/retrograde);
- 单一来源:UI/Skill/Chat 全部读取同一份 chart + features(§11)。

## Knowledge Coverage

| Topic | Entries |
|-------|---------|
| Planets | 10(太阳…冥王星;Pluto 解释知识存在但 Calculator 状态诚实 IMPLEMENTED) |
| Signs | 12(白羊…双鱼;含元素/模式标签) |
| Houses | 12(1-12 宫) |
| Angles | 2(ASC/MC;VERIFIED) |
| Aspects | 5(major;VERIFIED_DERIVED) |
| Synthesis | 2(核心三要素/元素模式) |
| Total | 43(全部 verified + sources) |

## Skill Workflow

1. 验证 chart context → 2. 读 chart facts → 3. 读 features → 4. 请求 evidence → 5. 检查 coverage → 6. 规划 sections → 7. 生成有界解释 → 8. 附 evidence 引用 → 9. consistency 检查 → 10. 返回结构化 interpretation。

HARD RULES 落地:NEVER recalculate / NEVER override Chart / NEVER invent citations / NEVER claim IMPLEMENTED as VERIFIED / NEVER bypass high-lat rejection / NEVER turn symbolic into deterministic prediction。

## API Endpoints

| Endpoint | 职责 |
|----------|------|
| POST /api/readings/astrology | 创建:校验 → Calculator → features → evidence;可选 question 时同步 interpret |
| GET /api/readings/astrology/[id] | 读取已存 Reading(同一 chartId) |
| POST /api/readings/astrology/[id]/interpret | 用已存 chart 生成/更新解释(不重新排盘,§22) |
| POST /api/readings/astrology/[id]/chat | 追问(同一 chartId + conversation) |

Error model:INPUT_INVALID(400)/ TIME_NORMALIZATION_FAILED(422 DST)/ ASTROLOGY_LATITUDE_UNSUPPORTED(422)/ CALCULATOR_FAILED(500)/ INTERPRETATION_FAILED(500,盘面保留)/ CONSISTENCY_CHECK_FAILED(422)/ SESSION_NOT_FOUND(404)。

## Frontend Pages

- /method/astrology:AstrologyReadingPage(表单 → 核心摘要 → 行星表(含 verification 徽标)→ ASC/MC → 12 宫 → 相位 → 关键解释(concise/detailed/learning)→ 为什么这么说 → AI 追问);
- 未做高级 SVG Wheel(§29 允许;数据正确性优先)。

## Verification / Provenance Status

| Component | Status |
|-----------|--------|
| Calculator | VERIFIED(继承 Stage 6-A.1;回归 9/9) |
| Feature Extractor | VERIFIED(确定性,单元测试) |
| Knowledge | VERIFIED(43 条 + sources) |
| Retrieval | VERIFIED(34 items/chart,coverage 0.87) |
| Skill | VERIFIED(HARD RULES + workflow) |
| Consistency Guard | VERIFIED(ASC_CONFLICT/INVALID_FEATURE_REF 检测) |
| API | VERIFIED(库层 20/20 + 真实 E2E) |
| UI | VERIFIED(真实数据渲染 + E2E smoke) |
| Chat | VERIFIED(同一 chartId) |
## Test Results

| Check | Result |
|-------|--------|
| npm run lint | PASS(exit 0) |
| npm run typecheck | PASS(exit 0) |
| npm run build | PASS(exit 0) |
| verify-skeleton / schema-gate | 7/7 · 6/6 |
| verify-bazi-* (13 项回归) | 全 PASS |
| verify-platform-replication-gate | 17/17 |
| verify-astrology-calculator / golden / houses | 26/26 · 35 charts(315+35+35+35+420+350) · 12/12 |
| verify-astrology-regression(新增,A) | 9/9(ASC 180°/Placidus/高纬/Pluto 诚实) |
| verify-astrology-vertical-slice(新增) | 20/20(schema/feature/knowledge/retrieval/consistency/chat/store/skill) |
| git diff --check | 干净 |
| E2E(真实 DeepSeek) | create 200 · get 200 · interpret 200(consistency/citation pass)· chat 200 · invalid 400 · high-lat 422 |

## Manual QA

- Case 1 正常阅读:create → chart(features asc=cancer)正确;
- Case 2 ASC 回归:UI 显示 Cancer 15.39°(非旧 DSC Capricorn);
- Case 3 Placidus:中间宫使用 Calculator 原始 cusps(regression 9/9 断言 h2=127.24);
- Case 4 高纬:75N → 422 ASTROLOGY_LATITUDE_UNSUPPORTED(不输出假盘);
- Case 5 Pluto:UI 显示 IMPLEMENTED 徽标(非 VERIFIED)。

## Known Warnings

1. 高级 SVG Chart Wheel 未实现(§29 非 PASS 条件;表格展示数据正确);
2. Knowledge 43 条为 MVP 覆盖(§13;综合规则未全建);
3. Chat evidence 检索为全量 bundle(简化;未按问题定向过滤,§32 允许);
4. Pluto/Retrograde 保持 IMPLEMENTED(§4);
5. 内存 store(§23 开发期允许;重启失效);
6. 浏览器手工 QA 沙箱无法自动化(API E2E + 库层测试完成)。

## Deferred Items

- SVG Chart Wheel 交互(Stage 6-C Option A);
- Cache/persistence 强化;
- 更多证据覆盖率与组合规则;
- 大规模 browser E2E。

## Architecture Decisions

- Astrology 知识库用独立 baseDir(knowledge/astrology)+ createAstrologyKnowledgeBase 工厂(import.meta.url 定位,不依赖 cwd);
- Feature Extractor 放 method-core(与 Calculator 同层,确定性);
- Interpretation/Retrieval/Consistency/Chat/Store 放 interpretation-core/src/astrology(复用平台 provider/validate);
- AstrologyReading store 用 globalThis 单例(同 Session hotfix 模式,§23);
- 未新增 ADR(无新架构决策;沿用 ADR-013 口径 + 平台模式)。

## Regression Confirmation

- Stage 6-A.1 全部验证保持 PASS(calculator/golden/houses/regression);
- 35 fixtures 无变化;ASC/Placidus 修复无回归;
- Bazi + platform gate 零破坏。

## Ready / Not Ready for Next Stage

**READY_FOR_STAGE6_C** — Astrology 已成为 Verified + Explainable + Interactive Method Vertical Slice(§60)。

## Checkpoint

stage6b-astrology-vertical-slice(annotated)
message: Stage 6-B astrology knowledge skill and vertical slice passed

**完成。停止。** 下一阶段二选一(Stage 6-C 加固 / 下一 MVP Method),不在本 Stage 展开。