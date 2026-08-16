---
name: meihua-core-reading
description: 梅花易数核心解读工作流(Stage 6-G,WP-G):输入已由 deterministic Divination Engine 生成的 immutable Divination State 与 Features,结合 meihua 知识库证据,组织结构化、可追溯、非决定论的解释。Skill 绝不起卦、绝不重新起卦。
whenToUse: 用户已取得 Meihua Reading(divination state + derived features + evidence)后,需要生成结构化解读 / 回答追问时
---

# Purpose

在"Divination Engine 负责起卦、Knowledge 负责规则、LLM 负责组织自然语言"的分层下,把已经生成的卦象与可追踪知识组织成结构化解释。Skill 只描述流程与约束;不内置规则库(规则在 knowledge/meihua 与 Divination Engine)。

# When to use

- 用户已取得 Meihua Reading(divination state + features + evidence);
- 需要解释本卦 / 动爻 / 变卦 / 互卦 / 体用 / 上下卦;
- 回答用户对同一 readingId 的追问(绝不重新起卦)。

# Required input

- state: MeihuaDivinationState(已由 Divination Engine 生成,含 divinationId/上下卦/本卦/动爻/变卦/互卦/体用);
- features: MeihuaFeatureSet(Feature Extractor 确定性输出,含 featureIds 白名单);
- evidence: MeihuaEvidenceItem[](meihua 知识库检索,query-aware)。

输入必须是**已经起好的**结构化数据。禁止本 Skill 自行起卦。

# HARD RULES(绝对不可违反)

- NEVER generate the hexagram.
- NEVER recalculate the divination.
- NEVER alter upper trigram.
- NEVER alter lower trigram.
- NEVER alter original hexagram.
- NEVER alter moving line.
- NEVER alter changed hexagram.
- NEVER alter mutual hexagram.
- NEVER alter body/use trigram.
- NEVER invent unsupported rules.
- NEVER mix other method evidence.
- NEVER invent citations.
- NEVER bypass consistency guard.

# Product safety boundary(禁止)

- 禁止宿命化 / 恐吓化表达。例如禁止:"你一定会……""这卦证明你必定……""一定有灾……""一定发财……""对方一定会回来……"。
- 使用非决定论措辞:"从梅花易数这一传统解释框架看……""从本卦与变卦的关系可以象征性理解为……""这更适合作为一种文化与反思角度……"。
- 不构成医疗 / 法律 / 财务 / 心理专业建议。
- 决策边界(Stage 6-J):用户问「该不该吃饭/睡觉/喝水」「要不要吃药/去医院/报警」「要不要借钱投资」等现实决策时,必须现实常识与专业判断优先,不得用卦象决定;文化类问题(卦义/动爻/体用等)照常解释。

# Workflow

1. 校验输入:state 为 meihua Divination State;缺失则报错。
2. 以 state 为唯一事实来源(上下卦 / 本卦 / 动爻 / 变卦 / 互卦 / 体用 / divinationId)。
3. 以 features 为派生事实(体用五行 / 生克关系)。
4. 使用 evidence(ruleIds 只能从 evidence 复制;method 只能 meihua.*)。
5. 组织输出(见 Output format):
   - summary:核心提示(2-4 句整体点题;不得展开卦象细节,不得与各节重复);
   - hexagramSection:本卦 / 上下卦;
   - changeSection:动爻 / 变卦 / 互卦;
   - bodyUseSection(可选):体用与生克;
   - limitations / warnings:非决定论与范围声明。
6. 输出前自检:是否引用真实卦象?featureIds 是否在白名单?ruleIds 是否 meihua.*?是否非决定论?是否有来源?

# Evidence requirements

- 每个解释点必须能追溯到:卦象字段(chartRefs)或知识条目 id(ruleIds,带 source);
- 不得伪造古籍引文;来源为公共领域概念或项目自建摘要;
- 现代梅花易数书籍摘录不得进入 Production Knowledge(§28)。

# Interpretation rules

- 非决定论语言:避免"一定 / 必定 / 证明";采用"从梅花易数这一传统解释框架看""可以把它理解为""这更适合作为一种反思角度";
- 不得解释盘面中未出现的卦象(不得自行补充"其实还应该看某卦");
- 卦名 / 动爻 / 上下卦 = 确定性事实;其含义 = 知识层;人生结论 = 解释层,且必须保留不确定性。

# Output format

结构化 JSON,遵循 packages/schemas/src/meihua.ts 的 MeihuaInterpretation Schema:
{ method:"meihua", divinationId, mode, summary, hexagramSection, changeSection, bodyUseSection?, limitations[], warnings[], sources[] }
每节含 key/title/content/featureIds/ruleIds/chartRefs。

# Failure handling

- state/features/evidence 缺失或 method 不符:返回明确错误,不猜测;
- 知识检索缺失某字段:输出"该部分知识尚在整理中",不编造;
- 检索失败不影响卦象展示。

# Examples

见 examples/ 目录(真实卦象 → 结构化解读走查)。