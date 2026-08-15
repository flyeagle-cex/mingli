# CHANGELOG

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