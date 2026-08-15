# STAGE 5-C RUNTIME HOTFIX REPORT — Relationship Domain Runtime Integration

> 日期:2026-08-14(Stage 5-C 验收后;真实浏览器 QA 发现运行时未贯通)
> 分支:stage5c-bazi-relationship(基于 stage5c-relationship-pass + session hotfix)
> 范围:只修复 runtime integration(Calculator features → RelationshipFeatures → ReadingSession → Chat → Planner → Prompt → UI);未增加命理能力;未改 relation/liunian 算法;未进入 Stage 6-0

---

## 1. Verdict

**PASS**

> 真实 QA 5 个症状全部修复;真实 6 轮连续对话(排盘→解读→core session→时机→地支关系→地点→只答时间→总结→为什么)HTTP 集成 9/9 PASS;验收指标 Domain Feature Availability / Timing Coverage / Branch Relation Coverage / Location Short-circuit = 100%,Generic dump on timing-only = 0,Fake relation / Fake timing year = 0,Chart drift = 0,Citation precision = 100%。

## 2. Root Cause

真实 QA 复现证明:用户在普通解读流程(未点「姻缘专题」tab)的 Follow-up Chat 中直接问关系问题。此时 session 是 Stage 5-B 的 core session(无 relationship 数据),chat 路由按 session.relationship 是否存在分发 → **所有关系问题退回 generic Bazi chat**。generic chat 无关系特征/无 timingWindows/无关系知识/无地点模板 → 5 个症状全部由此产生:

| QA 症状 | 根因 |
|---|---|
| ①哪几年值得关注只回大运 | generic chat 无 timingWindows(仅 chart facts 里的大运) |
| ②地支有哪些关系答不支持 | generic chat 的 OUT_OF_SCOPE/UNSUPPORTED 拦截(关系术语被拦)或泛泛描述 |
| ③在哪里遇到无模板短路 | generic chat 无 RELATIONSHIP_LOCATION 模板 |
| ④只回答时间仍输出性格地点 | generic chat 无 planner 限制,输出五行/十神/大运 |
| ⑤重新总结姻缘退化为 dump | generic chat 只做人格解读,无关系特征 |

次要根因:
- mapChartToKnowledgeRefs 从未映射 bazi.relationship.* 主题 → 任何 context 都不含关系知识条目(即使走关系解读,allowedKnowledgeRefs 也缺关系知识);
- relationship-chat 的 prompt 未按 intent 限制 section(timing-only 问题仍可输出 personality);
- 无数据(empty timingWindows / empty branchRelations)时 prompt 未要求诚实说明。

## 3. Why Existing Verifiers Missed It

- verify-bazi-relationship.mjs / eval-bazi-relationship.mjs 直接调用 runRelationshipAnalysis / runRelationshipChatTurn,**绕过了 chat 路由的 session.relationship 分发层** —— 测试用关系 session,从不测 core session 问关系问题;
- verify-bazi-chat.mjs 测 generic chat 的 OUT_OF_SCOPE 拦截(行为正确),但没测关系问题应被升级到关系域;
- 无端到端(HTTP route 层)回归:interpret(core)→ chat(关系问题) 这一用户真实路径从未被测试;
- 浏览器 QA 因沙箱限制此前未执行,直到用户联调才暴露。

## 4. Feature Data Flow Before / After

### Before(断裂)

```
relations.ts / liunian.ts(Calculator,可用)
  ↓ (只在 runRelationshipAnalysis 内部调用)
RelationshipFeatures(timingWindows + branchRelations)
  ↓ (只挂在 domain=relationship 的 session 上)
core session(普通解读)→ 无 relationship → chat 走 generic → 关系问题全部退回 → 5 症状
```

### After(贯通)

```
relations.ts / liunian.ts(Calculator)
  ↓ extractRelationshipFeatures(任意 chart 可现算)
RelationshipFeatures(timingWindows + branchRelations)
  ↓ ensureRelationshipOnSession(core session 自动升级,同一 canonical session,不建第二套)
ReadingSession.relationship(features + knowledge)
  ↓ chat 意图感知分发(classifyBaziIntent:RELATIONSHIP_* / CONCEPT_EXPLANATION)
runRelationshipChatTurn
  ↓ planner(按 intent 限制 section:timing-only 禁 personality;关系禁不支持;无数据诚实说明)
  ↓ prompt(chart_facts + RELATIONSHIP FEATURES + 关系知识 + 守卫)
grounded 关系回答(引用实际窗口/结构关系;地点/对象特征模板短路)
```
## 5. Exact Fix

### Fix A — knowledge 映射补 relationship 主题(mapping.ts + context.ts)

- mapChartToKnowledgeRefs 增加 6 条 bazi.relationship.* 映射(palace / ten-gods / gender-note / branch-relations / liunian / limits),基于 chart 字段存在性(不伪造 Calculator 结果);
- buildKnowledgeContext 增加可选 preferTopics:关系域传入 ['relationship'] 使关系条目优先保留,不被 CONTEXT_ENTRY_LIMIT=12 截断;
- runRelationshipAnalysis 与 ensureRelationshipOnSession 均用 preferTopics。

### Fix B — chat 意图感知分发(chat/route.ts)

- 用 classifyBaziIntent(message, history) 判断意图;RELATIONSHIP_* / CONCEPT_EXPLANATION → 关系域;
- ensureRelationshipOnSession(session):若 session 无 relationship,从 immutable chart 现算 features + 构建关系知识,挂到同一 canonical session(不调 LLM,不改 chart,不建第二套);
- 关系域走 runRelationshipChatTurn;其余走 runChatTurn(兼容 Stage 5-B)。

### Fix C — planner 按 intent 限制 section(relationship-chat.ts)

- RELATIONSHIP_TIMING 或 "只回答时间/只谈时间" → 只列流年观察窗口,禁止五行/十神/性格/大运 dump;
- RELATIONSHIP_INTERACTION 或含 地支/六合/六冲/相冲/刑/害/破 → 引用实际结构关系,禁止"不支持合冲刑害";
- RELATIONSHIP_LOCATION / PARTNER 具体特征 → 模板短路(不调 LLM);
- 通用:任何关系域回答必须引用 Calculator 实际结果,禁止声称平台不支持;
- timingWindows=[] → 明示"缺少 Calculator Evidence",不得拿大运替代;branchRelations=[] → 明示"当前计算未发现已支持的结构关系"。

## 6. Real Browser QA Before / After

### Before(真实 QA 报告 + 本机复现)

| 问题 | Before |
|---|---|
| 未来哪几年更值得关注 | 只回大运(己巳/戊辰),无年份窗口;intent=CHART_QUESTION |
| 我的地支有哪些关系 | 说"地支是干支标记系统,不构成性格"或"不支持合冲刑害" |
| 在哪里遇到对象 | 无模板,generic 性格回答;intent=CHART_QUESTION |
| 只回答时间 | 大运阶段转换描述(时间但非窗口)+ 性格 |
| 重新总结姻缘 | 五行/十神 dump |

### After(真实 HTTP 集成 9/9 PASS)

| 问题 | After |
|---|---|
| 未来哪几年更值得关注 | RELATIONSHIP_TIMING;引用实际窗口 2029/2030/2032/2033/2035 |
| 我的地支有哪些关系 | 引用实际 寅申冲/寅申刑(与 Calculator 核对一致);并诚实说明"日支辰未参与其他关系"(§I) |
| 在哪里遇到对象 | RELATIONSHIP_LOCATION 模板短路(deterministic provider) |
| 只回答时间 | 只列窗口年份与依据;dump hits = NONE |
| 重新总结姻缘 | 围绕关系(日支观察位置/结构关系/十神 REVIEW_REQUIRED) |
| 为什么是这几年 | 引用前文年份上下文(2029/2030/2032/2033/2035) |

## 7. Regression Results

| 检查 | 结果 |
|---|---|
| verify-bazi-runtime(新增,§F-J)| 13/13(core 升级/窗口进 prompt/关系进 prompt/知识白名单/planner/location+对象模板短路/无数据诚实回答) |
| verify-bazi-session(回归)| 15/15 |
| verify-bazi-relationship(回归)| 28/28 |
| verify-bazi-chat(回归)| 15/15 |
| verify-bazi-knowledge(回归)| 16/16 |
| verify-bazi-calculator / golden / dayun| 18/18 · 130/0 · 14/14 |
| verify-bazi-interpretation / relations / liunian| 17/17 · 9/9 · 8/8 |
| verify-skeleton / schema-gate| 7/7 · 6/6 |
| npm run lint / typecheck / build| 全 PASS |
| git diff --check| 干净 |

### 验收指标(§验收指标)

| 指标 | 目标 | 结果 |
|---|---|---|
| Domain Feature Availability | 100% | 100%(core session 自动升级,features 挂同一 canonical session) |
| Timing Question Coverage | 100% | 100%(Q1/Q6 引用实际窗口年份) |
| Branch Relation Question Coverage | 100% | 100%(Q2 引用寅申冲/刑,与 Calculator 核对一致) |
| Location Short-circuit | 100% | 100%(Q3 RELATIONSHIP_LOCATION + deterministic) |
| Generic Personality Dump on timing-only | 0 | 0(Q4 dump hits NONE) |
| Fake relation | 0 | 0(寅申冲/刑 = Calculator 实际输出;辰无关系被如实说明) |
| Fake timing year | 0 | 0(Q1/Q6 年份 ⊆ 窗口 2029/2030/2032/2033/2035) |
| Chart drift | 0 | 0(四柱 甲申丙寅庚辰癸未 不变;回答基于 immutable chart) |
| Citation precision | 100% | 100%(knowledgeRefs ⊆ allowedKnowledgeRefs:relationship.palace + four-pillars) |

## 8. Constraints Honored

| 约束 | 状态 |
|---|---|
| 未增加命理能力 / 未改 relation·liunian 算法 | 保持(仅复用已有 Calculator) |
| 未放宽 guard | 保持(relationshipGuards + 白名单未动) |
| 未让 LLM 自算 relation / liunian | 保持(features 全部来自 Calculator) |
| 未加更强预测 Prompt | 保持(仅加输出范围限制/诚实说明指令) |
| immutable Chart / 60min TTL / no DB / 守卫 | 保持 |

## 9. Affected Files

| 文件 | 改动 |
|---|---|
| packages/knowledge-core/src/mapping.ts| 新增 bazi.relationship.* 映射 |
| packages/knowledge-core/src/context.ts| buildKnowledgeContext 支持 preferTopics |
| packages/interpretation-core/src/domain/relationship.ts| runRelationshipAnalysis 用 preferTopics;新增 ensureRelationshipOnSession |
| packages/interpretation-core/src/domain/relationship-chat.ts| plannerInstruction(按 intent 限制)+ prompt 强化(引用实际 features/禁止不支持/无数据诚实) |
| packages/interpretation-core/src/session.ts| relationship.interpretation 可选(features-only 升级) |
| apps/web/src/app/api/readings/bazi/chat/route.ts| 意图感知分发 + ensureRelationshipOnSession |
| scripts/verify-bazi-runtime.mjs| 新增集成回归(13 checks) |

---

**完成。停止。** 未进入 Stage 6-0。