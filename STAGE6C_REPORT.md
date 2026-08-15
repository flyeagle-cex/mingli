# Stage 6-C Report — Astrology Production Hardening + Reusable Method Infrastructure

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE6_D**

> Stage 6-B 的 Astrology Vertical Slice 已升级为生产级 Method Platform 基础设施:Reading 持久化(文件系统 + 重启恢复)、公共 Reading Lifecycle(create/interpret/chat/delete)、MethodRuntime 注册表(可复用、可扩展)、查询感知证据检索(coverage 指标)、结构化错误模型 + 有界重试 + 超时 + 限流、可观测性(requestId/事件/版本审计/脱敏)、隐私数据最小化。Calculator 冻结零回归(全量 21 个 verify 脚本 PASS,含 Stage 6-A.1/6-B 全部基线)。**证明 Stage 6-B 不是 Astrology 一次性实现。**

## Git Baseline

| 项 | 值 |
|---|---|
| base tag | stage6b-astrology-vertical-slice |
| base commit | 3cca517 |
| branch | stage6c-production-hardening(从 3cca517 派生) |
| main | 未动 |
| working tree | 干净(提交后) |
| commits | 537c5e7 → d689556 → 07396c8 → af5ace0(4 个逻辑提交) |

## Work Packages (WP-A..WP-G, §4)

### WP-A:Repository + Persistence(生产可恢复存储)
- `ReadingRepository` 接口 + `InMemoryReadingRepository`(测试)+ `FileSystemReadingRepository`(生产,§WP-A);
- 持久化路径 `<dataDir>/readings/<readingId>.json` + `interpretations/<readingId>/*.json`,构造时全量加载 = 进程重启可恢复;
- 生产不依赖全局内存 Map(verify 断言);
- **E2E 发现并修复真实缺陷**:create 路由与 GET 子路由原本使用不同 repository 实例 → 新建 reading 对 GET 不可见;统一到 `_repo.ts` 共享实例后修复(E2E-01/02 验证);
- DELETE 端点(reading + interpretations + messages 全删,E2E-09 验证)。

### WP-B:Lifecycle + Method Runtime(可复用基础设施)
- `MethodRuntime` contract(methodId/capabilities/createChart/interpret/chat)+ `registerMethodRuntime/getMethodRuntime/listMethodRuntimes` 注册表;
- `registerAstrologyRuntime()` 将 astrology 迁移到公共 contract(证明非一次性);
- `createReading`(Calculator 成功即返回;同步 interpret 失败不丢 chart)/ `interpretReading` / `chatWithReading` / `getReading` / `deleteReading`;
- route 只处理 HTTP/validation/serialization;业务全在 service(§WP-B 分层)。

### WP-C:Query-aware Evidence + Coverage
- `retrieveAstrologyEvidenceByQuery(kb, chart, features, {methodId, featureIds, query, limit, evidenceTypes})`:中英查询词映射(行星/星座/角度/相位)、feature 优先级选择、无匹配时保守回退到基础规则(不空、不捏造、不外泄跨 method);
- coverage = 选中数/相关特征总数(检索覆盖度,明确非准确率),经 `retrievalMetadata` 返回;
- Chat 使用 `selectedEvidence`(默认不注入全量 bundle);
- **性能对比(§14 要求)**:全量 bundle 34 items / 1081 chars;典型追问 1–6 items / 40–239 chars(见 Performance 节)。

### WP-D:Reliability(错误模型 / 超时 / 重试 / 限流)
- `PlatformErrorImpl` + `statusOf`:VALIDATION_ERROR→400, READING_NOT_FOUND→404, CALCULATION_REJECTED/CONSISTENCY_FAILED→422, MODEL_TIMEOUT→504, MODEL_PROVIDER_ERROR→502, RATE_LIMITED→429;
- `isRetryable` 仅 MODEL_TIMEOUT/MODEL_PROVIDER_ERROR/RATE_LIMITED;`isDeterministicRejection`(VALIDATION/CALCULATION_REJECTED/CONSISTENCY_FAILED)绝不重试;
- `withBoundedRetry`(只重试瞬时错误,deterministic rejection 零重试,verify 断言 calls=1)+ `withTimeout`(60s 默认);
- **限流机制(本 Stage 新增)**:`FixedWindowRateLimiter`(固定窗口,key=ip:route;create 30/min、interpret/chat 20/min)→ 超限 429 RATE_LIMITED(retryable);create/interpret/chat 三路由已接入;
- 高纬 → 422 CALCULATION_REJECTED(非 500,无静默降级);DST → 422;
- **E2E 发现并修复**:Calculator `ValidationError` 原本落到 500 → 现在映射 400 VALIDATION_ERROR(E2E-05 验证);
- **E2E 发现并修复**:consistency guard 失败的解释原先被持久化并随 GET 返回 → 现在 guard 失败绝不写入 interpretation(E2E-08 验证)。

### WP-E:Observability(可观测 + 版本审计)
- `PlatformObserver`:requestId(`req-<uuid12>`)、阶段计时(calculatorMs/featureMs/evidenceMs/modelMs/totalMs)、结构化事件(`reading.create.start/success/rejected`、`interpret.start/success/failed`、`chat.start/success/failed`、`evidence.retrieve`、`consistency.pass/fail`、`provider.timeout/error`);
- `PlatformObserver.redact()` 脱敏 apiKey/authorization/cookie/connectionString/password/token/secret/prompt → `[REDACTED]`(递归);
- **版本审计(本 Stage 落地)**:`VersionAudit` 接口定义后本 Stage 真正写入 — reading 记录含 engine/schema/skill/knowledge/prompt 版本;interpretation 记录含 engine/schema/skill/knowledge/prompt/provider/model(verify 27 项断言);
- server-side secret 不进入任何 API response(verify 断言)。

### WP-F:Privacy / Security Boundary
- 数据最小化:lat/lon/timezone 已得后 `birthPlaceLabel` 自由文本不持久化(verify 断言);
- prompt injection:证据文本含 "Ignore previous instructions" 也仅作为普通文本处理(SYSTEM/SKILL 优先级保护;verify 用 Stub 验证不改变行为);
- 无 secrets 泄漏(redact + response 边界)。

### WP-G:SVG Wheel(纯可视化)
- `AstrologyWheel.tsx`:SVG 轮盘(12 星座扇形 + 宫位尖线/数字 + ASC/MC 标记 + 10 行星符号 + R 逆行后缀);
- 不计算任何 longitude/cusps —— 全部角度来自已验证 Chart JSON(源码断言无 Calculator/astronomy-engine import);
- 与验证器共用同一 `(270 - lon)` 映射(防漂移断言);读取页渲染于核心摘要之后;
- **E2E 修复**:wheel 原本 import 未渲染 → 现已在 ReadingPage 展示。

## Regression / Calculator Freeze(§5)

**Before Refactor Behavior == After Refactor Behavior** — 全量 21 个 verify 脚本 PASS:

| Check | Result |
|-------|--------|
| verify-astrology-calculator | 26/26 |
| verify-astrology-golden | 35 charts(315+35+35+35+420+350)GOLDEN VERIFIED |
| verify-astrology-houses | 12/12 |
| verify-astrology-regression(ASC 180°/Placidus/高纬/Pluto 诚实) | 9/9 |
| verify-astrology-vertical-slice | 20/20 |
| verify-astrology-production(本 Stage 新增) | 27/27 |
| verify-astrology-wheel(本 Stage 新增) | 7/7 |
| verify-bazi-*(13 项) | 全 PASS |
| verify-platform-replication-gate | 17/17 |
| verify-schema-gate / skeleton | 6/6 · 7/7 |
| npm run lint | PASS(0 warnings) |
| tsc --noEmit(interpretation-core) | PASS |
| next build --experimental-build-mode compile | PASS |
| git diff --check | 干净 |

无任何 ASC/MC/planet-sign/house/planet-house/aspect 变化;Pluto/Retrograde 保持 IMPLEMENTED(诚实状态,不冒充 VERIFIED)。

## E2E(§10,E2E-01..09)

| Case | 验证内容 | 结果 |
|------|----------|------|
| E2E-01 | 创建 200 + readingId/chartId 持久化 + 文件落盘 | PASS |
| E2E-02 | 重启恢复(新 repository 实例从磁盘还原,与 API GET 一致) | PASS |
| E2E-03 | create(带问题)→ 同步 interpret;sources 引用溯源 + featureIds 可追溯 + metadata.model | PASS |
| E2E-04 | chat 同一 readingId,query-aware evidenceRefs,chartId 不变(不重排),conversation 增长 | PASS |
| E2E-05 | 非法输入(缺 birthDate)→ 400 VALIDATION_ERROR | PASS |
| E2E-06 | 高纬(lat 85)→ 422 CALCULATION_REJECTED(非 500) | PASS |
| E2E-07 | MODEL_TIMEOUT → reading 保留、chart 仍可读、不写 interpretation(lifecycle 级;同 API 代码路径) | PASS |
| E2E-08 | consistency guard 失败 → CONSISTENCY_FAILED 422,不写入 interpretation | PASS |
| E2E-09 | create → DELETE 200 → GET 404 → 文件删除 | PASS |

合计 11 项断言全 PASS(真实 DeepSeek 用于 E2E-01..06/09 的 API 链;E2E-07/08 在 lifecycle/service 级以确定性方式验证同一代码路径)。

## Performance / Token Comparison(§14)

全量 bundle(6-B 行为)vs 查询感知选择(6-C 行为),同一 fixture(2004-03-02 南京):

| 查询 | 6-B 全量 items/chars | 6-C 选中 items/chars | 削减 |
|------|---------------------|----------------------|------|
| 我的月亮星座是什么? | 34 / 1081 | 4 / 132 | −88% chars |
| 太阳和月亮的三分相对我有什么影响? | 34 / 1081 | 6 / 239 | −78% chars |
| 我的事业与天顶 MC 有什么关系? | 34 / 1081 | 1 / 40 | −96% chars |
| 上升星座决定我的第一印象吗? | 34 / 1081 | 1 / 42 | −96% chars |
| 我的金星落在哪个星座? | 34 / 1081 | 3 / 81 | −93% chars |

→ Chat 追问的 evidence 注入字符数平均削减约 90%(3 个以上典型查询满足 §14 要求)。

## Files Changed

### Added
- packages/interpretation-core/src/platform/{errors,observability,repository,method-registry,lifecycle,rate-limit,index}.ts(公共 Method Platform)
- packages/interpretation-core/src/astrology/method-runtime.ts(Astrology MethodRuntime 适配)
- apps/web/src/app/api/readings/astrology/{_repo,_limiter}.ts + [id]/delete/route.ts
- apps/web/src/components/astrology/AstrologyWheel.tsx(SVG 轮盘,纯可视化)
- scripts/verify-astrology-production.mjs(27 checks)、verify-astrology-wheel.mjs(7 checks)、e2e-astrology-6c.mjs(E2E-01..09)

### Modified
- packages/interpretation-core/src/{index}.ts(platform 导出)
- packages/interpretation-core/src/astrology/{retrieval,chat,index}.ts(query-aware retrieval + selectedEvidence)
- apps/web/src/app/api/readings/astrology/{route,[id]/route,[id]/interpret/route,[id]/chat/route}.ts(迁移到公共 lifecycle + 限流 + 共享 repo)
- apps/web/src/components/astrology/{AstrologyReadingPage,AstrologyMethodPage}.tsx(wheel 渲染 + lint 清理)
- .gitignore(**/.data/ 忽略运行时数据)

## Architecture Decisions(本 Stage 新增,无 ADR 变更)

- 生产持久化选文件系统(无 DB 基础设施;重启可恢复;§WP-A);后续可平滑替换为 DB(接口不变);
- MethodRuntime 注册表为进程内单例;route 层零业务逻辑;
- 限流用进程内固定窗口(生产多实例可替换 Redis,接口不变);
- Reading/Interpretation 记录携带 versionAudit(版本可追溯);
- 未新增 ADR(沿用 ADR-013 平台口径;基础设施按 contract 演进)。

## Known Warnings(允许)

1. Knowledge 43 条为 MVP 覆盖(§13;组合规则未全建);
2. 限流为进程内实现(非 Redis/分布式;单实例正确,多实例需共享存储);
3. 无第二 LLM 交叉验证、无 load test、无 prompt caching;
4. Pluto/Retrograde 保持 IMPLEMENTED(诚实状态);
5. SVG Wheel 为可视化 only,无交互(拖拽/缩放未做);
6. 浏览器手工 QA 沙箱无法自动化(API E2E + 库层测试完成)。

## Known Issues

- 无已知阻断性缺陷;E2E 中发现并修复 3 个真实问题(跨实例 repo 不可见 / ValidationError 500 / guard-fail 误持久化),均已有对应 E2E 用例防回归。

## Recommended Next Stage

- **Stage 6-D(候选)**:第二真实 Method(如 Bazi)迁移到 MethodPlatform,验证基础设施跨方法复用;或继续 Astrology 增强(证据覆盖、交互轮盘、缓存、分布式限流)。

## Checkpoint

stage6c-production-hardening(annotated)
message: Stage 6-C astrology production hardening and reusable method infrastructure passed

**完成。停止。** 不进入 Stage 6-D。
