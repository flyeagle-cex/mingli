# STAGE 6-0 V2 REPORT — Platform + Domain Replication Gate

> 日期:2026-08-15
> 主实现模式:PTC
> 分支:stage6-platform-domain-replication(基于 stage5c-relationship-pass + 两个 hotfix)
> 决策依据:ADR-009/010/011/012、STAGE3-5C 报告、总规划 V3.0 Stage 6-0 V2 规格(§1-122)

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_SECOND_METHOD**

> Method Platform 与 Domain Platform 已抽取;ReadingSession<TChart> 泛化;Domain Registry + contextual intent + lazy enrichment + dispatch 全部通用;Fake Method(probe)+ Fake Domain(probe.topic-x)probes 证明平台摆脱 Bazi/Relationship 硬编码。第二个 Method(Western Astrology)只需实现 Calculator/Chart/Knowledge/Skill/Planner/Resolvers/UI,无需重写 Provider/Session/Guards/Chat Runtime/Domain Runtime。

> Warning(不阻塞):① Dayun/Liunian Ground Truth Gap 延续;② REVIEWED 知识待复核;③ Provider 非确定性;④ 内存 Session 临时性;⑤ 浏览器 QA 人工必选(沙箱无法自动化);⑥ Domain 适配器(chat/ensure)仍以 bazi 类型参数化,平台契约已定义但第二个 Method 适配器尚未实例验证(由 probe 近似验证)。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage5c-bazi-relationship(HEAD = cec9750,含 Session Hotfix + Runtime Hotfix) |
| 新分支 | stage6-platform-domain-replication |
| 历史 tag | stage0-pass … stage5c-relationship-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. Method Coupling Inventory(§8/§102)

### A — Bazi-specific(保持 Method-specific,§66)

- BaziChartData / Four Pillars / Five Elements / Ten Gods / Dayun / Relations / Liunian;
- Bazi Knowledge IDs(bazi.basics.* / bazi.shishen.* / bazi.relationship.* 等);
- Bazi ChartRef paths(fourPillars.day 等,§57);
- Bazi Unsupported Claims(格局/喜用神/神煞/流年吉凶/真太阳时);
- Bazi Core Planner(core-reading prompt);
- Bazi Knowledge Mapping(mapChartToKnowledgeRefs 的 bazi 部分);
- Bazi Chart Renderer。

### B — Platform-generic(第二个 Method 不得重写,§65/§113)

- LLM Provider(DeepSeek/Stub,完全 Method-agnostic,§40);
- Session Store / TTL 60min / randomUUID / no-listing / globalThis singleton;
- Conversation runtime(sequence/timestamp/retry/failed-turn/TTL/history);
- Citation 校验 + allowed refs 白名单(§37-39);
- Safety / Prompt Injection Guard 框架;
- Generic retry / repair;
- Skill Loader 框架(path/version/validation,§32-33);
- Shared Reading UX(Shell/Panel/Accordion/FollowUpChat/Loading/Error/Retry,§68);
- Domain lifecycle / lazy enrichment 框架 / Domain Registry(§13/§20/§23);
- Contextual intent runtime(§16-19)。

### C — Partially reusable(Platform runtime + Method/Domain 内容,§26-28/§34-38)

- Planner runtime(section allowlist 机制;内容 Method/Domain-specific);
- ChartRef checker(框架通用;resolver Method-specific 注入);
- FeatureRef checker(框架通用;resolver Domain-specific 注入);
- Unsupported Claim guard(框架通用;规则 Method/Domain-specific);
- Knowledge mapping(框架通用;mapping 规则 Method-specific);
- Guard framework(Shared → Method → Domain → Citation,§35)。
## 4. Domain Coupling Inventory(§9/§103)

### Relationship-specific(保持 Domain-specific,§11/§67)

- dayBranch 作为关系观察位置(relationshipPalace);
- 关系十神(REVIEW_REQUIRED 性别口径);
- Bazi branch relations(六合/六冲/三合/三会/刑/害/破);
- Bazi Liunian 关系 timing;
- relationship timing windows(attentionLevel/evidenceStrength);
- Bazi relationship knowledge(7 条);
- Bazi relationship skill(relationship-reading);
- relationship-specific 禁止主张(地点/婚期/对象特征/藏干)。

### Domain-generic(任何 Domain 复用,ADR-012/§10/§20-23/§46)

- Domain identity(methodId.domainId,§15);
- Domain Registry(registerDomain/getDomain/resolveDomainIntent,§13/§16);
- MethodDomain 契约(classifyIntent/extractFeatures/ensureOnSession/chat/knowledgeTopics/skillId,§12);
- Contextual Intent Resolution(message + history + activeDomain,§18-19);
- Lazy Domain Enrichment(ensureDomainOnSession → 同一 canonical session,§20/§23);
- Domain-aware Chat Dispatch(contextual intent → resolve → ensure → dispatch,§46-47);
- Planner section allowlist 机制(§26-27);
- Domain Guard framework(§34-35);
- Knowledge topic preference(preferTopics,§29);
- FeatureRef resolver 注入点(§37)。

### Partial(框架通用,内容 Domain-specific)

- Intent keywords(框架=平台,关键词=Domain);
- Planner 内容(框架=平台,allowlist=Domain);
- Domain guards 规则列表(框架=平台,规则=Domain)。

## 5. Runtime Architecture(§104)

```
Platform(interpretation-core/src/domain/runtime.ts)
├── MethodDomain 契约(TChart/TFeatures/TPlan)
├── DomainRegistry(methodId.domainId → MethodDomain)
├── resolveDomainIntent(message + history + activeDomain)
├── ensureDomainOnSession(session, domainKey)(lazy, canonical)
└── dispatchDomainChat(session, message, history)(contextual → ensure → chat)

Methods
├── bazi
│   ├── Calculator(method-core)
│   ├── ChartSchema(BaziChartData)
│   ├── KnowledgeMapping(mapChartToKnowledgeRefs bazi 部分)
│   ├── CoreReadingPolicy(prompt/planner)
│   ├── ChartRefResolver(resolveChartRef)
│   └── Domains
│       └── relationship(bazi-relationship-domain.ts 注册 bazi.relationship)
└── probe(test-only)
    └── topic-x(probe-domain.mjs 注册 probe.topic-x)
└── astrology(future,本 Gate 不实现)
```

## 6. Canonical Session(§105)

确认:**one reading = one session**。

- ReadingSession<TChart> 泛型承载任意 method chart(§43/§87);
- session.domains['methodId.domainId'] 保存已挂载 Domain 状态(features/createdAt/version,§22);
- Domain 只 enrich 同一 session,禁止建第二套(§21);
- Fake Domain Probe 验证:probe session → topic-x → lazy enrich → **同一 session id** → chat(§109)。

## 7. Domain Dispatch(§106)

旧逻辑已永久淘汰:

```
session.relationship exists ? relationship : generic   ← 已淘汰(§46/§47/§106)
```

新逻辑已冻结:

```
current message
  ↓ contextual intent resolution(message + history + activeDomain)
  ↓ resolve domain
  ↓ ensure domain on session if necessary(lazy)
  ↓ dispatch
```

chat route 已改用 dispatchDomainChat;verify-platform-replication-gate 断言:bazi.relationship 命中/历史沿用/非域问题 → null。
## 8. Reuse Map(§107)

| Capability | Reuse | Ownership |
| ---------- | ----- | --------- |
| Provider | Full | Platform |
| Session | Full | Platform |
| Citation Guard | Full | Platform |
| Safety Guard | Full | Platform |
| Domain Lifecycle | Full | Platform |
| Intent Framework | Partial | Platform + Method |
| Feature Extractor | None | Method Domain |
| Planner Runtime | Partial | Platform + Domain |
| Calculator | None | Method |
| Knowledge Mapping | Method-specific | Method |
| Domain Knowledge | None | Method Domain |
| Chat UI | Full | Platform |
| Chart UI | None | Method |

## 9. Fake Method Probe(§51/§88/§108)

**PASS** — method=probe,chart={metricA:10, metricB:'x'}(非四柱字段):

- ReadingSession<probe chart> 创建成功(§87 typecheck probe);
- SessionStore create/lookup/TTL 与 chart 类型无关;
- dispatchDomainChat(probe session, 'topic-x 怎么样?') → probe.topic-x;
- 证明 Session/Intent/Provider/Chat 不依赖 Bazi 字段。

## 10. Fake Domain Probe(§52/§54/§109)

**PASS** — probe.topic-x:

```
generic probe session(无任何 domain 数据)
  ↓ 用户提出 topic-x 问题
  ↓ resolveDomainIntent → probe.topic-x
  ↓ ensureDomainOnSession(lazy:metricA/metricB/topicXLevel 现算)
  ↓ 同一 canonical session id(断言相等)
  ↓ domain chat(Stub provider,引用确定性 features:metricA=10 topicXLevel=20)
```

历史追问沿用:上轮 topic-x → '为什么?' → 仍路由到 probe.topic-x(§18/§109)。
## 11. Bazi Regression(§85/§110)

| 检查 | 结果 |
|---|---|
| verify-bazi-calculator / golden / dayun | 18/18 · 130/0 · 14/14 |
| verify-bazi-knowledge | 16/16 |
| verify-bazi-interpretation | 17/17 |
| verify-bazi-chat | 15/15 |
| verify-bazi-relations / liunian | 9/9 · 8/8 |
| verify-bazi-relationship | 28/28 |
| verify-bazi-runtime(红线,§81/§82) | 13/13 |
| verify-bazi-session | 15/15 |
| verify-skeleton / schema-gate | 7/7 · 6/6 |
| verify-platform-replication-gate(新增,§50/§86) | 17/17 |
| npm run lint / typecheck / build | 全 PASS |
| git diff --check | 干净 |

## 12. Historical Bug Regression(§111)

Stage 5-C Runtime Hotfix 5 个原症状均未回归(verify-bazi-runtime 13/13 + platform gate 内 bazi.relationship dispatch 断言):

| 症状 | 状态 |
| ---- | ---- |
| core session 问关系 → 必须进入关系域 | ✓(dispatchDomainChat) |
| timing 问题 → 必须用 timingWindows | ✓(features 进入 prompt) |
| relation 问题 → 必须用 branchRelations | ✓ |
| location 问题 → 必须短路 | ✓(模板短路) |
| why these years → 保留时机上下文 | ✓(历史语境沿用) |

## 13. Second Method Readiness(§112-113)

### 如果现在开始 Western Astrology,需要新增(§112)

- [ ] Astrology Input(出生时间/地点/坐标归一化);
- [ ] Astrology Calculator(Ephemeris → Planets/Houses/Aspects);
- [ ] Astrology Chart Schema(AstrologyChartData:planets[]/houses[]/aspects[]/angles/degrees,§56);
- [ ] Astrology Evidence;
- [ ] Astrology Knowledge;
- [ ] Astrology Skill;
- [ ] Astrology Planner;
- [ ] Astrology ChartRef resolver(支持 chart.planets[3].longitude / chart.aspects[5],§57);
- [ ] Astrology Unsupported Claims;
- [ ] Astrology Chart Renderer(AstrologyWheel/PlanetTable/AspectTable,§69);
- [ ] MethodAdapter + Domain(如 astrology.relationship)注册。

### 不需要新增(§113,平台已就绪)

- Provider(DeepSeek/Stub);
- Session Store / TTL / UUID;
- Chat Storage / Conversation runtime;
- Citation Framework / allowed refs;
- Safety Framework / Prompt Injection Framework;
- Domain Lifecycle / Lazy Domain Enrichment Framework;
- Contextual Intent Runtime / Domain Registry;
- Shared Chat UI / Reading Shell。

## 14. Remaining Warnings(§114)

1. Dayun Ground Truth Gap(IMPLEMENTED,AI/UI 带 caution);
2. Liunian Ground Truth Gap(ADR-011 记录);
3. Stage 4 REVIEWED 知识(11/63)待多源复核;
4. Provider 非确定性 / 偶发拒绝(守卫兜底);
5. 内存 Session 临时性(重启失效/单实例;globalThis 单例,§98);
6. 浏览器 QA 人工必选(沙箱无法自动化,§84);
7. Domain 适配器当前以 bazi 类型参数化,第二 Method 适配器实例尚未验证(probe 近似)。

## 15. Scope Check(§115)

| 禁止项 | 状态 |
|---|---|
| Astrology implementation | 未实现 |
| Astrology dependencies | 未引入 |
| Astrology knowledge / skill | 未创建 |
| Study / Career domain | 未创建 |
| Database / Account / Vector DB / Embedding | 未接入 |
| 新 Bazi prediction capability | 未新增 |

---

## Checkpoint

stage6-platform-domain-pass(annotated)
message: Stage 6-0 V2 platform and domain replication gate passed with warnings — ready for second method

**完成。停止。** 不得自动进入 Stage 6-A。
