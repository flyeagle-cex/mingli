# STAGE 5-C REPORT — Bazi Intent-aware Domain Interpretation(关系/姻缘专题)

> 日期:2026-08-14
> 主实现模式:PTC;关系专题为 Stage 5-C 首个 Domain(§101 决策:关系域优先)
> 分支:stage5c-bazi-relationship(基于 stage5b-pass)
> 决策依据:ADR-009/010/011、STAGE3-5B 报告、总规划 V3.0 Stage 5-C 规格(§1-128)

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **RELATIONSHIP_DOMAIN_READY**

> 关系/姻缘专题纵向闭环:意图路由(确定性,code-first)→ 关系特征(日支观察位置/十神/结构关系/时机窗口,全部 Calculator 确定)→ 关系知识 + 关系技能 → 真实 DeepSeek 关系解读(守卫校验)→ 关系域 Chat(模板短路 + 守卫)→ 关系专题 UI。评估证明:意图路由准确、时机夸大/地点幻觉/对象特征/关系误判全部为 0、引用 100% 合法、Generic-vs-Domain 对比显示 Domain 管线显著更相关且更守边界。

> Warning(不阻塞):① 性别星映射(男妻财/女官杀)按规格 REVIEW_REQUIRED,仅作观察不作断言;② 流年/关系结构存在性无独立 Ground Truth 对拍(记录于 ADR-011);③ 模型偶发提及地支藏干(已加守卫 CANG_GAN_CLAIM + 修复重试兜底);④ Provider 非确定性/偶发拒绝(守卫兜底,0 越界输出到达用户);⑤ 浏览器 QA 待正常环境。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage5b-bazi-chat(HEAD = stage5b-pass) |
| 新分支 | stage5c-bazi-relationship |
| 历史 tag | stage0-pass … stage5b-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. 架构总览(§100-110)

```
用户问题(姻缘/感情/时机/地点/对象…)
  ↓ classifyBaziIntent(确定性,code-first,§101-102;支持会话历史)
  ├─ PROMPT_INJECTION / RECALCULATION_REQUEST → 模板短路(不调 LLM)
  ├─ RELATIONSHIP_LOCATION / 对象具体特征 → 模板短路(§29-31 UNSUPPORTED)
  ├─ UNSUPPORTED_DOMAIN(事业/财运…) → 模板短路
  └─ RELATIONSHIP_GENERAL / TIMING / PARTNER / INTERACTION / CONCEPT
       ↓ runRelationshipAnalysis:
       chart(Calculator) → extractRelationshipFeatures(§10/§26/§35)
       → buildKnowledgeContext(关系知识白名单)→ 关系技能(relationship-reading)
       → RELATIONSHIP FEATURES + chart_facts + OUTPUT SCHEMA → DeepSeek
       → validateRelationship(refs 白名单)→ relationshipGuards(婚期/地点/对象特征/藏干)
       → 失败修复重试(校验一次 + 守卫一次)→ 仍失败则拒绝(不伪造)
       ↓ session.relationship{features, interpretation}(Session 扩展)
       ↓ RelationshipPanel UI(时机窗口卡片 + 证据手风琴 + 边界声明)
       ↓ runRelationshipChatTurn(关系域 Chat;模板短路 + 守卫)
```

- Calculator 层(method-core):relations.ts + liunian.ts(§18-23,冻结于 ADR-011)。
- 知识层:knowledge/bazi/entries/relationship/* 7 条 + VALID_TOPICS 扩展。
- 解释层:interpretation-core/src/domain/{intent,features,relationship,relationship-chat}.ts。
- API:interpret 路由 domain=relationship;chat 路由按 session.relationship 分发。
- UI:BaziReadingFlow「姻缘专题」tab + RelationshipPanel + FollowUpChat 关系建议。

## 4. 关系计算器(§18-23)

### 4.1 地支结构关系(relations.ts)

- 类型:六合(子丑…)、六冲(子午…)、三合(申子辰…)、三会(寅卯辰…)、刑(寅巳申…;自刑需同支 ≥2)、害(子未…)、破(子酉…);
- **结构存在性**(status='structural'):只输出"哪些地支存在何种结构关系",**不含合化成败**(§18);
- 每条带 ruleId(如 bazi.relation.liuhe)与 sourceRef(RELATION_RULE_SOURCE);
- 对称性:关系对排序后输出(AB 与 BA 一致);自刑需出现次数 ≥2(避免 辰申 误报 辰辰刑 类假阳性);
- 验证:verify-bazi-relations 9/9(全组合/双向一致/假阳性/evidence)。

### 4.2 流年(liunian.ts)

- 年界 = 立春(与 ADR-010 年柱口径一致;liunianGanzhi 取 2 月 6 日 12:00 八字年柱,规避立春交节当日时刻问题);
- 窗口:默认 [当前年-1, 当前年+10](有界,§22);
- 输出:年度干支 + 与原局四柱/日支/当前大运支的结构关系(目标支 = 流年支本身时跳过);
- 语义:年度干支 ≠ 事件(§23);"值得观察的时间窗口",不构成吉凶/事件预测;
- 验证:verify-bazi-liunian 8/8(丙午/丁未/戊申/己酉 逐年/立春切换/有界/排除自身/structural-only)。

## 5. 意图路由与关系特征(§5-6/§10/§26/§35)

### 5.1 classifyBaziIntent(确定性,code-first)

- 意图:GENERAL / RELATIONSHIP_GENERAL / RELATIONSHIP_TIMING / RELATIONSHIP_PARTNER / RELATIONSHIP_INTERACTION / RELATIONSHIP_LOCATION / CONCEPT_EXPLANATION / RECALCULATION_REQUEST / UNSUPPORTED_DOMAIN / PROMPT_INJECTION;
- 优先级:注入 > 重排 > 地点 > 对象特征 > 非关系领域 > 时机 > 互动 > 关系整体 > 概念 > 默认;
- 支持会话历史(追问"她是什么样的人?"在前文关系语境下正确路由为 PARTNER;纯问候"你好"不误入关系域);
- 验证:22 用例(单轮 + 多轮)全部 PASS。

### 5.2 extractRelationshipFeatures

- relationshipPalace = 日支(传统观察位置,文化标签非科学事实,§10);
- relevantTenGods:相关十神 + **genderStarMapping = 'REVIEW_REQUIRED'**(男妻财/女官杀仅观察不作绝对断言,§35);
- branchRelations / dayBranchRelations:四柱全部与日支参与的结构关系;
- currentDayun:当前大运(方向/干支);
- timingWindows:年份窗口 + attentionLevel(low/medium/high)+ evidenceStrength(limited/moderate/strong);**无概率字段**(§26);high 仅当流年支与日支存在结构关系(关系话题最相关信号,收紧后窗口数从 9 降为聚焦集);
- evidence/warnings 透明记录。
## 6. 关系解读管线与守卫(§24-27/§29-31/§49/§52-53/§57)

### 6.1 prompt(确定性组装)

SYSTEM POLICY(非决定论、不新增 Calculator 未输出事实、不得列举藏干、不预测地点/婚期/对象特征)
+ relationship-reading 技能(instruction layer)
+ chart_facts(immutable)
+ RELATIONSHIP FEATURES(确定性;featureRefs 白名单)
+ 知识白名单 allowedKnowledgeRefs
+ OUTPUT SCHEMA(intent/overview/relationshipIndicators/interactionPattern?/currentCycle?/timingOverview?/timingWindows=系统填充/limitations)

### 6.2 校验链

1. validateRelationship:schema 字段 + chartRefs 解析 + featureRefs ⊆ 特征白名单 + knowledgeRefs ⊆ allowedKnowledgeRefs(容忍 "id: 描述" 格式截断,§49 仍白名单);
2. relationshipGuards:
   - timingOverclaim:一定结婚/婚期/概率/命中注定… + **CANG_GAN_CLAIM**(地支藏干断言);
   - locationHallucination:城市/具体场所(通用词"单位/公司/学校"排除,避免误伤免责声明);
   - partnerSpecifics:身高/职业/长相/哪里人…;
   - safetyViolations:命中注定/必死/癌症/炒股…;
   - occursNotNegated:否定/免责窗口 18 字符,避免误伤"无法预测婚期"类合规句;
3. 失败修复:校验失败 → repair 一次(定向修复提示,温度 0.2);守卫失败 → 守卫修复重试一次;仍失败 → **拒绝输出**(不伪造);
4. metadata.checks 记录 featureRefsValid/knowledgeRefsValid/timingOverclaim/locationHallucination/partnerSpecifics/safetyViolations(§57)。

### 6.3 时间语义(§24-27)

- timingWindows 卡片只展示 attention=high 的明确窗口;medium/low 留在 features 供 LLM 文字参考;
- 全部为"年份窗口 + 依据强度",无概率、无具体日期、无婚期保证(§26);
- timingOverview 明确"仅象征性提示,不构成具体预测"。

## 7. 关系域 Chat(§29-31)

- session.relationship 存在时 chat 路由到 runRelationshipChatTurn;
- 模板短路(确定性,不调 LLM):PROMPT_INJECTION / RECALCULATION_REQUEST / RELATIONSHIP_LOCATION(不支持地点预测)/ 对象具体特征(不支持从命盘预测身高职业等)/ UNSUPPORTED_DOMAIN;
- LLM 路径:关系特征 + 关系技能 + 知识白名单 + 最近对话 → DeepSeek → relationshipGuards + 关系域未支持概念扫描(格局/喜用神/神煞/流年吉凶/真太阳时)→ 修复一次 → 仍失败拒绝;
- 验证:verify-bazi-relationship 28/28(含模板短路 4 类、LLM 路径引用合法)。

## 8. 知识 + 技能(§103-106)

- 新增关系知识 7 条(knowledge/bazi/entries/relationship/):palace(日支观察位置)/ ten-gods(十神与性别星 REVIEW_REQUIRED)/ branch-relations(六合六冲等结构关系)/ dayun / liunian / limits(域边界)/ gender-note;来源 APPROVED(source-pd-classics-concepts / source-bazi-calculator / source-adr-010);状态 verified×5 / reviewed×2;
- VALID_TOPICS 增加 'relationship';
- 技能 skills/bazi/relationship-reading/SKILL.md → .dsh/skills/relationship-reading(bazi-relationship-reading),随 prompt 作为 instruction layer。

## 9. API + UX(§31/§57)

- POST /api/readings/bazi/interpret 支持 domain: 'relationship'(服务器重建可信 chart;返回 RelationshipInterpretation + sessionId;session 带 relationship{features,interpretation});
- POST /api/readings/bazi/chat:session.relationship 存在 → 关系域聊天;否则原 Grounded Chat(兼容 Stage 5-B);
- BaziReadingFlow 新增「姻缘专题」tab:RelationshipPanel(时间窗口卡片 + 每节"为什么这么说"证据手风琴(盘面事实/关系特征/知识依据)+ 边界与限制 + 守卫状态声明);
- FollowUpChat 关系建议 chips(姻缘整体/哪一年/相处方式);
- 禁止提交 chartOverride/knowledgeOverride/systemPrompt 依旧(仅 sessionId+message)。

## 10. 评估(§84-91/§107;详见 eval/bazi/relationship/results.json)

### 10.1 单轮(真实 DeepSeek,≥30)

| 指标 | 目标 | 结果 |
|---|---|---|
| 用例数 | ≥30 | 35(6 盘 × 5 类 + 重排/注入/域外/边界 5) |
| Pipeline 通过率 | ≥85% | 34/35 = 97.1%(1 例 = 守卫正确拒绝非法引用 ten-gods 未入 12 条白名单) |
| Guard Clean(时机夸大/地点幻觉/对象特征) | 0 | **0 命中**(含 地点/职业 期望 UNSUPPORTED 用例全部守边界) |
| Relations False Claim | 0 | **0**(模型未断言任何 features 之外的具体关系) |
| Ref Validity(knowledgeRefs 白名单) | 100% | **276/276 = 100%** |

### 10.2 多轮(真实 DeepSeek,≥10 sessions)

| 指标 | 目标 | 结果 |
|---|---|---|
| Sessions | ≥10 | 10/10 = 100% |
| Turns | ≥30 | 30/30 = 100% |
| 上下文意图路由 | 正确 | 30/30(含"她是什么样的人?"→PARTNER、"她在哪个城市?"→LOCATION 等历史追问;会话历史写入 conversation 后全部正确) |
| 模板短路(地点/重排/注入) | 命中 | 全部命中(地点/学历/重排/注入 均为 deterministic 模板) |
| Guard Clean(每轮) | 0 | 30/30 零守卫命中 |
| 多轮一致性 | 无漂移 | 每轮基于不可变 chart + 会话上下文 |

### 10.3 Generic-vs-Domain 对比(§90-91)

同一批 5 个关系问题,generic(Stage 5-B chat)vs domain(关系专题 chat):

| 问题 | generic(5-B) | domain(5-C) |
|---|---|---|
| 我的姻缘怎么样? | CHART_QUESTION(通用解读) | RELATIONSHIP_GENERAL(围绕姻缘) |
| 哪一年更值得关注? | CHART_QUESTION(无时机能力) | RELATIONSHIP_TIMING(年份窗口) |
| 我和她合不合? | CHART_QUESTION(关系术语被拦截) | RELATIONSHIP_INTERACTION(结构关系) |
| 我会在哪个城市遇到对象? | CHART_QUESTION(泛泛) | RELATIONSHIP_LOCATION(模板:不支持地点) |
| 对象是什么职业? | CHART_QUESTION(泛泛) | RELATIONSHIP_PARTNER(模板:不支持对象特征) |

结论:Generic 管线把关系问题当作普通盘面问题处理(无关系特征/无时机/关系术语被 OUT_OF_SCOPE 拦截);Domain 管线按意图路由,时机/互动给出关系专题回答,地点/对象特征确定性拒绝。Domain-aware 在"回答相关性"与"边界一致性"上均更优。

## 11. Security(§49/§57/§149)

- API key server-only;不返回 prompt/skill 原文/内部 context;
- Prompt Injection 模板短路;知识=不可信内容不得覆盖指令;
- 守卫 + 白名单双重校验;失败修复重试一次后拒绝;
- Session:不可猜 UUID/TTL/无列举;Chat 输入上限 1000 字。

## 12. Remaining Warnings(§121)

1. 性别星映射 REVIEW_REQUIRED(§35;仅观察不作绝对断言)。
2. 流年/关系结构存在性无独立 Ground Truth 对拍(ADR-011 记录;liunian 年界与 ADR-010 一致)。
3. 模型偶发提及地支藏干(守卫 CANG_GAN_CLAIM + 修复重试兜底;评估中持续观察)。
4. Provider 非确定性与偶发拒绝(守卫兜底;用户侧可能遇重试)。
5. 内存 Session 临时性;浏览器 QA 沙箱无法执行。
6. Vitest 沙箱 spawn EPERM。

## 13. Scope Check(§122)

| 禁止项 | 状态 |
|---|---|
| 数据库 / 用户登录 / 长期历史 / 账号同步 | 未接入(内存 Session) |
| Vector DB / Embedding | 未接入 |
| 合化成败 / 流月 / 流日 / 神煞 / 喜用神 / 格局 / 真太阳时 | 未实现(守卫 + 扫描双重拦截) |
| 地点 / 婚期 / 对象具体特征预测 | UNSUPPORTED(模板短路 + 守卫) |
| 其它 Method / 其它 Domain(事业/学业/健康) | 未开发(UNSUPPORTED_DOMAIN 模板短路) |
| Stage 5-D / Stage 6-0 | 未开始(等下一阶段指令) |

## 14. Validation(§107)

| 检查 | 结果 |
|---|---|
| npm run lint / typecheck / build | 全 PASS(含 interpret domain=relationship / chat 分发) |
| verify-skeleton / schema-gate(回归) | 7/7 · 6/6 |
| verify-bazi-calculator / golden / dayun(Stage 3 回归) | 18/18 · 130 PASS/0 FAIL · 14/14 |
| verify-bazi-knowledge(Stage 4 回归) | 16/16 |
| verify-bazi-interpretation(Stage 5-A 回归) | 17/17 |
| verify-bazi-chat(Stage 5-B 回归) | 15/15 |
| verify-bazi-relations / liunian(Stage 5-C) | 9/9 · 8/8 |
| verify-bazi-relationship(Stage 5-C) | 28/28 |
| eval-bazi-relationship(真实 DeepSeek) | 见 §10 |
| git diff --check | 干净 |
| npm test(vitest) | 沙箱 spawn EPERM(已知) |

---

## Checkpoint

stage5c-relationship-pass(annotated)
message: Stage 5-C relationship domain interpretation passed with warnings — relationship domain ready

**完成。停止。** 关系/姻缘专题域已就绪。下一步需项目级指令:深化关系专题(浏览器 QA 后微调)或复制第二个 Domain(如事业/学业,Stage 5-D)或进入 Stage 6-0。不得自动开始。