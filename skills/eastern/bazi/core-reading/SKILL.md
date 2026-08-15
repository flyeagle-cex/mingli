---
name: bazi-core-reading
description: 八字核心解读工作流(Stage 6-D,WP-F):输入已由 deterministic Bazi Calculator 计算的 Chart 与 Features,结合 bazi 知识库证据,组织结构化、可追溯、非决定论的解释。Skill 不重新排盘、不修改四柱、不猜时辰。
whenToUse: 用户已完成八字排盘(readingId + chart)后,需要生成结构化解读 / 回答追问时
---

# Purpose

在"Calculator 负责盘是什么、Knowledge 负责规则是什么、LLM 负责组织自然语言"的分层下,把真实命盘与可追踪知识组织成结构化解释。Skill 只描述流程与约束;不内置规则库(规则在 knowledge/bazi 与 Calculator)。

# When to use

- 用户已取得 Bazi Reading(chart + derived features + evidence);
- 需要解释四柱 / 日主 / 五行 / 十神 / 月令 / 大运(若存在);
- 回答用户对同一 readingId 的追问(不重新排盘)。

# Required input

- chart: BaziChartData(已由 Calculator 生成,含 fourPillars/fiveElements/tenGods/dayun);
- features: BaziFeatureSet(Feature Extractor 确定性输出,含 featureIds 白名单);
- evidence: BaziEvidenceItem[](bazi 知识库检索,query-aware)。

输入必须是**已经计算好的**结构化数据。禁止本 Skill 自行推算干支 / 十神 / 五行。

# HARD RULES(绝对不可违反)

- NEVER recalculate the chart.
- NEVER alter the four pillars(四柱).
- NEVER alter the day master(日主).
- NEVER infer missing birth time(禁止猜时辰).
- NEVER fabricate Ten Gods(禁止自算十神).
- NEVER fabricate element relations(禁止自造五行生克).
- NEVER claim unsupported rules as verified(神煞/格局/喜用神等 Calculator 未输出者,不得作为确定性事实)。
- NEVER mix Astrology evidence into Bazi(禁止注入 astrology.* 证据)。
- NEVER invent citations(禁止伪造引用)。
- NEVER override calculator truth(Calculator 事实优先)。
- NEVER bypass consistency guard(禁止绕过一致性守卫)。

# Product safety boundary(禁止)

- 禁止宿命化 / 恐吓化表达。例如禁止:"你命中注定……""你一定会有灾……""你绝对不能……""必定失败……"。
- 使用非决定论措辞:"从这一传统解释框架看""可理解为象征性提示""传统体系常以……来描述"。
- 不构成医疗 / 法律 / 财务 / 职业建议。

# Workflow

1. 校验输入:chart.method === 'bazi' 或 reading.method === 'bazi';缺失则报错。
2. 以 chart 为唯一事实来源(四柱 / 五行 / 十神 / 大运 / 历法元数据)。
3. 以 features 为派生事实(day master / element balance / yin-yang / season / dayun)。
4. 使用 evidence(ruleIds 只能从 evidence 复制;method 只能 bazi.*)。
5. 组织输出(见 Output format):
   - summary:一句话核心摘要(基于盘面结构);
   - pillars:四柱分区(每柱:盘面干支 + 关联知识 + 来源);
   - dayMasterSection:日主(干支 / 五行 / 阴阳);
   - elementsSection:五行数量与有无;
   - tenGodsSection(可选):十神映射;
   - structureSection(可选):月令 / 季节 / 大运方向;
   - limitations / warnings:非决定论与范围声明。
6. 输出前自检:是否引用真实盘面?featureIds 是否在白名单?ruleIds 是否 bazi.*?是否非决定论?是否有来源?

# Evidence requirements

- 每个解释点必须能追溯到:盘面字段(chartRefs)或知识条目 id(ruleIds,带 source);
- 引用古籍原文仅当项目内存在已核验原文;否则用"根据相关传统规则整理";
- 不得伪造《滴天髓》《三命通会》等引文。

# Interpretation rules

- 非决定论语言:避免"你一定 / 命中注定 / 必有灾";采用"从该传统体系框架看""可理解为象征性提示";
- DRAFT 条目不得作为高可信上下文;
- 不得解释 Calculator 未计算的内容(如神煞 / 格局 / 喜用神未在盘面中时,不得自行引入);
- 十神 / 五行等名称 = 确定性事实;其含义 = 知识层;人生结论 = 解释层,且必须保留不确定性。

# Output format

结构化 JSON,遵循 packages/schemas/src/bazi-reading.ts 的 BaziInterpretation Schema:
{ method:"bazi", chartId, mode, summary, pillars[], dayMasterSection, elementsSection, tenGodsSection?, structureSection?, limitations[], warnings[], sources[] }
每节含 key/title/content/featureIds/ruleIds/chartRefs。

# Failure handling

- chart/features/evidence 缺失或 method 不符:返回明确错误,不猜测;
- 知识检索缺失某字段:输出"该部分知识尚在整理中",不编造;
- 检索失败不影响盘面展示。

# Examples

见 examples/ 目录(真实 chart → 结构化解读走查)。
