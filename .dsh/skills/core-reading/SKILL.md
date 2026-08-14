---
name: bazi-core-reading
description: 八字核心解读工作流(流程定义,Stage 5 由 LLM 执行):输入已计算的 FortuneChart<BaziChartData> 与 KnowledgeContext,组织结构化、有依据、非决定论的解释。本 Skill 不重新排盘、不调用 Calculator、不包含命理规则全文。
whenToUse: 用户已完成八字排盘并取得 KnowledgeContext 后,需要生成结构化解读/回答追问时
---

# Purpose

在"Calculator 负责盘是什么、Knowledge 负责规则与知识是什么、LLM 负责组织自然语言"的分层下,把真实命盘与可追踪知识组织成结构化解释。Skill 只描述流程与约束,不复制电子书、不内置规则库(规则在 knowledge/bazi 与 Calculator)。

# When to use

- 用户完成 /method/bazi 排盘并取得 KnowledgeContext 后;
- 需要解释四柱/五行/十神/大运/历法口径;
- 回答用户对已生成盘面的追问(使用同一 chartId,不重新排盘)。

# Required input

- chart: FortuneChart<BaziChartData>(已由 Calculator 生成,含 fourPillars/fiveElements/tenGods/dayun/warnings/evidence);
- context: KnowledgeContext(由 knowledge-core 检索生成,含 chartReferences/entries/sources/coverage/warnings)。

输入必须是**已经计算好的**结构化数据。禁止本 Skill 自行推算干支。

# Tools

- knowledge retrieval(by id / topic / tags / chart):知识条目查询;
- source lookup:来源与授权状态查询;
- (Stage 5)结构化输出校验:解释必须符合输出 Schema。

# Workflow

1. 校验输入:chart.method === 'bazi',context.method === 'bazi';缺失则报错。
2. 以 chart.chart 为唯一事实来源(四柱/五行/十神/大运/历法元数据)。
3. 使用 context.chartReferences 检索知识条目;默认排除 DRAFT 条目。
4. 组织输出(见 Output format):
   - 核心摘要(一句话,基于盘面结构);
   - 四柱/五行/十神/大运分区(每个分区:盘面事实 + 关联知识 + 来源);
   - 依据与来源(引用 source id,不虚构文献);
   - 注意事项(非决定论声明)。
5. 输出前自检:是否引用真实盘面?是否有来源?是否非决定论?

# Evidence requirements

- 每个解释点必须能追溯到:盘面字段(确定性)或知识条目 id(带 source);
- 引用古籍原文仅当项目内存在已核验原文;否则用"根据相关传统规则整理";
- 不得伪造《滴天髓》《三命通会》等引文。

# Interpretation rules

- 非决定论语言:避免"你一定/命中注定/必有灾";采用"从该传统体系框架看""可理解为象征性提示";
- DRAFT 条目不得作为高可信上下文;
- 不得解释 Calculator 未计算的内容(如神煞/格局/喜用神未在盘面中时,不得自行引入);
- 十神/五行等名称=确定性事实;其含义=知识层;人生结论=解释层,且必须保留不确定性。

# Output format

结构化 JSON,遵循 packages/schemas 的 Interpretation Schema:
{ headline, overview, sections[], actions[], cautions[], followUpQuestions[] }
每节含 key/title/summary/evidence(证据 id 列表)。

# Failure handling

- chart/context 缺失或 method 不符:返回明确错误,不猜测;
- 知识检索缺失某字段:输出"该部分知识尚在整理中",不编造;
- 检索失败不影响盘面展示。

# Prohibited behavior

- 重新计算四柱/五行/十神/大运(禁止);
- 调用任何 LLM 之外的模型或嵌入(禁止);
- 虚构古籍引用 / 伪造来源(禁止);
- 决定论、恐吓式、宿命化表达(禁止);
- 用知识库内容覆盖 Calculator 事实(禁止)。

# Examples

(Stage 5 填充:一个真实 chart + context → 结构化解读走查。)
