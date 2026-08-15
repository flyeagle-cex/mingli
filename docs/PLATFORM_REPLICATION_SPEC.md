# PLATFORM REPLICATION SPEC(Stage 6-0 V2)

> 更新:2026-08-15(Stage 6-0 V2)。
> 目的:第二个 Method(Western Astrology)与后续 Domain 的接入规范。
> 依赖:ADR-012(平台边界)、METHOD_CAPABILITY_MATRIX.md、DOMAIN_CAPABILITY_MATRIX.md。

---

## 1. 总原则(§4/§65-67)

- 已被 Bazi 验证 **且** 马上会被 Astrology 使用 → 允许平台化;否则保持 Method-specific;
- 禁止 UniversalMetaphysicsEngine / SuperMethodRuntime / MagicDomainFramework;
- 平台能力不重复实现(Provider/Session/Guards/Chat Runtime/Domain Runtime/Shared UX);
- Method-specific 必须独立(Calculator/Chart/Knowledge/Skill/Planner/Resolvers/UI);
- Domain-specific 必须独立(bazi.relationship ≠ astrology.relationship)。

## 2. 运行时数据流(§79 冻结)

```
User Message
  ↓ Shared Intent Runtime
  ↓ Method Intent Policy
  ↓ Resolve Domain(contextual: message + history + activeDomain)
  ↓ ensureDomainOnSession(lazy, 同一 canonical session)
  ↓ Method/Domain Features(deterministic)
  ↓ Knowledge Retrieval(method + domain + topic preference)
  ↓ Domain Planner(subintent → allowed sections)
  ↓ Allowed Refs(chartRefs/featureRefs/knowledgeRefs)
  ↓ LLM Provider(Method-agnostic)
  ↓ Shared Validation
  ↓ Method/Domain Guards
  ↓ Response
```

## 3. Domain Dispatch(§46-47 冻结)

```
current message
  ↓ contextual intent resolution
  ↓ resolve domain
  ↓ ensure domain on session if necessary
  ↓ dispatch
```

旧逻辑(session.domainExists ? domain : generic)永久淘汰。

---

## 4. Method Replication Checklist(§63)

新 Method 最少需要:

- [ ] Method identity(schemas MethodId 注册)
- [ ] Input schema(FortuneChartInput 或扩展)
- [ ] Calculator(确定性排盘)
- [ ] Chart schema(方法专属 chart 类型,FortuneChart<T> 承载)
- [ ] Evidence(buildEvidence)
- [ ] Golden verification(golden cases + verify 脚本)
- [ ] Knowledge(entries + SOURCES)
- [ ] Knowledge mapping(mapChartToKnowledgeRefs 扩展)
- [ ] Core Skill(skills/{method}/core-reading)
- [ ] Core Planner/Policy(解读 prompt + 非决定论规则)
- [ ] ChartRef resolver(method-specific,§57 支持 array/浮点路径)
- [ ] Unsupported claims policy
- [ ] Chart renderer(method-specific UI)
- [ ] API routes(/api/calculators/{method} /api/readings/{method}/...)
- [ ] 平台注册:MethodAdapter + Domain(如有)注册

## 5. Domain Replication Checklist(§64)

新 Domain 最少需要:

- [ ] Domain identity(methodId.domainId,如 astrology.relationship)
- [ ] Intent definitions(域关键词 → subintent)
- [ ] Contextual intent rules(历史语境沿用)
- [ ] Domain Feature Extractor(deterministic,§24/§25)
- [ ] Domain Feature schema
- [ ] Domain Feature verifier
- [ ] Domain Knowledge(method + domain 隔离,§31)
- [ ] Domain Skill(skillId = 'method/purpose',§32)
- [ ] Domain Planner(§26-27:subintent → allowed sections)
- [ ] Allowed sections(timing-only 禁 personality dump,§27-28)
- [ ] FeatureRef resolver(域特征引用)
- [ ] Domain Guards(域政策,§34-35)
- [ ] Lazy session enrichment(ensureDomainOnSession,§23)
- [ ] Chat routing(注册到 Registry + dispatch 生效,§46)
- [ ] Runtime integration test(route-level,§83)
- [ ] Browser smoke(§84)

## 6. 测试金字塔(§48-49)

```
Unit
  ↓ Domain integration
  ↓ API route integration
  ↓ Session runtime integration
  ↓ Browser smoke(人工 QA 必需,§84)
```

规则(§83):Product-facing Domain 必须至少有 Route-level integration;内部函数 PASS 不等于整体 PASS。
## 7. 平台能力(第二个 Method 不应重写,§65/§113)

| 能力 | 复用 | 归属 |
| ---- | ---- | ---- |
| DeepSeek/Stub Provider | Full | Platform |
| Session Store / TTL / UUID / no-listing | Full | Platform |
| Conversation runtime(sequence/timestamp/retry/TTL/history)| Full | Platform |
| Citation checker(allowed refs 白名单)| Full | Platform |
| Safety guard / Prompt injection guard | Full | Platform |
| Generic retry / repair | Full | Platform |
| Chat storage | Full | Platform |
| Generic chat UI | Full | Platform |
| Domain lifecycle / lazy enrichment 框架 | Full | Platform |
| Contextual intent runtime | Full | Platform |
| Domain Registry | Full | Platform |
| Shared Reading UX(Shell/Panel/Accordion/Chat)| Full | Platform |

## 8. Method-specific(必须独立,§66)

| 能力 | 归属 |
| ---- | ---- |
| Calculator | Method |
| Chart | Method |
| Ephemeris mapping | Method |
| Knowledge | Method |
| Core Skill | Method |
| Method Planner | Method |
| ChartRef resolver | Method |
| Unsupported claims | Method |
| Chart Renderer | Method |

## 9. Domain-specific(必须独立,§67)

| 能力 | 归属 |
| ---- | ---- |
| Domain features | Method Domain |
| Domain knowledge | Method Domain |
| Domain planner | Method Domain |
| Domain restrictions(guards)| Method Domain |

## 10. 知识隔离(§31/§91)

- bazi.relationship 只加载 bazi relationship 主题;
- 未来 astrology.relationship 只加载 astrology relationship 主题;
- 受控:context entries ≤ 12(§30),不得因多 Domain 全塞入。

## 11. Skill 隔离(§32-33/§92)

- skillId = 'method/purpose'(bazi/core-reading, bazi/relationship-reading, astrology/core-reading...);
- 平台负责 path resolution / version / validation / loading;
- Skill 内容 Method-specific。

## 12. Guard 层次(§34-35 冻结)

```
Shared Safety
  ↓ Method Unsupported Claims
  ↓ Domain Unsupported Claims
  ↓ Citation / Feature Validation
```

## 13. Fake Probe 规范(§51-54)

- probe method:chart = { metricA, metricB }(非四柱,验证平台不依赖固定字段);
- probe.topic-x domain:generic session → intent → lazy enrich → same session → chat;
- 只存在于 scripts/tests/fixtures(§53),不进生产 Schema。

## 14. 验收(§116-118)

READY_FOR_SECOND_METHOD 条件:

- [x] All Bazi regressions PASS;
- [x] Method runtime 不再结构性 Bazi-only;
- [x] Domain lifecycle 不再结构性 Relationship-only;
- [x] Canonical session works generically;
- [x] Contextual intent drives domain dispatch;
- [x] Lazy domain enrichment generic probe PASS;
- [x] Citation / safety / provider reusable;
- [x] ChartRef resolver method-specific injectable;
- [x] Domain Feature resolver domain-specific injectable;
- [x] Fake Method Probe PASS;
- [x] Fake Domain Probe PASS。
