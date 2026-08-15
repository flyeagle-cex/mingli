# ADR-012:Method Platform 与 Domain Platform 边界(Stage 6-0 V2)

- 状态:已接受(2026-08-15,Stage 6-0 V2)
- 关联:ADR-009(Method Identity / Calculator Contract)、ADR-010(年界/日界)、ADR-011(关系/流年域边界)
- 注意:ADR-008 继续预留(大六壬流派口径),本 ADR 使用 ADR-012。

---

## 背景

Stage 3-5 完成了 Bazi Vertical Slice 与 Relationship Domain。第二个 Method(Western Astrology)启动前,必须区分:哪些能力属于 Method Platform(任何 Method 复用)、哪些属于 Domain Platform(任何 Domain 复用)、哪些必须保持 Method/Domain-specific。本 ADR 冻结平台边界与运行时数据流。

## 决策(V1 冻结)

### 1. Method Platform(全复用,第二个 Method 不得重写)

| 能力 | 归属 |
|---|---|
| LLM Provider(DeepSeek/Stub)| Platform(完全 Method-agnostic,§40)|
| Session Store / TTL 60min / randomUUID / no-listing | Platform |
| Conversation runtime(sequence/timestamp/retry/history/TTL)| Platform(§45)|
| Citation 校验 / allowed refs 白名单 | Platform(§37-39)|
| Safety / Prompt Injection Guard 框架 | Platform |
| Skill Loader 框架(path/version/validation,§32-33)| Platform |
| Shared Reading UX(Shell/InterpretationPanel/EvidenceAccordion/FollowUpChat/Loading/Error/Retry)| Platform(§68)|
| Domain lifecycle / lazy enrichment 框架 | Platform(§20/§23/§52)|
| Domain-aware chat dispatch(contextual intent → resolve → ensure → dispatch,§46-47)| Platform |

### 2. Domain Platform(任何 Domain 复用)

- Domain Registry(methodId.domainId → MethodDomain,§13/§15);
- MethodDomain 契约(classifyIntent / extractFeatures / ensureOnSession / chat / knowledgeTopics / skillId,§12);
- Contextual Intent Resolution(current message + recent conversation + activeDomain,§18-19);
- Lazy Domain Enrichment(ensureDomainOnSession,同一 canonical session,§20/§23);
- Domain Planner runtime(section allowlist,subintent → allowed sections,§26-27);
- Domain Guard framework(Shared → Method → Domain → Citation/Feature,§34-35);
- 三级引用验证(chartRefs / featureRefs / knowledgeRefs,§38)。

### 3. Method-specific(必须独立,§66)

- Calculator / Chart Schema / Evidence / Golden 验证;
- Knowledge entries 与 mapping;
- Core Skill 内容;
- Core Planner / Policy;
- ChartRef resolver;
- Unsupported Claims 政策;
- Chart Renderer(§69)。

### 4. Domain-specific(必须独立,§67)

- Domain features(bazi.relationship = 日支/十神/relations/liunian/dayun;astrology.relationship 未来 = Venus/Mars/7th house/aspects,二者不共用算法,§25);
- Domain knowledge / skill / planner 内容;
- Domain guards(地点/对象特征/婚期/藏干 等政策)。

### 5. Canonical Session 原则(§21)

一个 Reading = 一个 ReadingSession。Domain 只 enrich(domains['methodId.domainId']),禁止创建第二套 session。

### 6. Domain Dispatch(§46-47 冻结,替代旧逻辑)

```
current message
  ↓ contextual intent resolution(message + history + activeDomain)
  ↓ resolve domain
  ↓ ensure domain on session if necessary(lazy)
  ↓ dispatch
```

旧逻辑(session.domainExists ? domain : generic)永久淘汰。

### 7. Domain Features 必须 deterministic(§24)

Domain Features = deterministic or explicitly validated feature layer;LLM 不得产生 features。

### 8. 禁止(§4/§14)

- 不建 UniversalMetaphysicsEngine / SuperMethodRuntime / MagicDomainFramework;
- 不同 Method 同名 Domain(如 astrology.relationship)不共用领域算法;
- Provider 内禁止 if bazi / if relationship(§40)。

## 规则落地

- packages/interpretation-core/src/domain/runtime.ts:MethodDomain 契约 + DomainRegistry + resolveDomainIntent + ensureDomainOnSession + dispatchDomainChat;
- packages/interpretation-core/src/domain/bazi-relationship-domain.ts:bazi.relationship 注册(自动注册,幂等);
- packages/interpretation-core/src/session.ts:ReadingSession<TChart> 泛型 + domains 存储;
- apps/web/src/app/api/readings/bazi/chat/route.ts:dispatchDomainChat(§46);
- scripts/verify-platform-replication-gate.mjs:Fake Method(probe)+ Fake Domain(probe.topic-x)probes。

## 后果

- 第二个 Method(Western Astrology)只需实现 Calculator/Chart/Knowledge/Skill/Planner/Resolvers/UI(§112);
- Provider/Session/Guards/Chat Runtime/Domain Runtime 不重写(§113);
- 平台化不得回归任何 Stage 3-5-C 真实行为(§80);verify-bazi-runtime 为红线(§81)。