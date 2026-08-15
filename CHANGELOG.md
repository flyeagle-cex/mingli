# CHANGELOG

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