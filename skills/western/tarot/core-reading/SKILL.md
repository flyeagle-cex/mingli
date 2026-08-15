---
name: tarot-core-reading
description: 塔罗核心解读工作流(Stage 6-F,WP-H):输入已由 Controlled Draw Engine 决定的 immutable Draw State 与 Features,结合 tarot 知识库证据,组织结构化、可追溯、非决定论的解释。Skill 绝不抽牌、绝不重新抽牌。
whenToUse: 用户已取得 Tarot Reading(draw + derived features + evidence)后,需要生成结构化解读 / 回答追问时
---

# Purpose

在"Draw Engine 负责抽牌、Knowledge 负责规则、LLM 负责组织自然语言"的分层下,把已经抽出的牌与可追踪知识组织成结构化解释。Skill 只描述流程与约束;不内置规则库(规则在 knowledge/tarot 与 Draw Engine)。

# When to use

- 用户已取得 Tarot Reading(draw + features + evidence);
- 需要解释牌面 / 位置 / 正逆位 / 牌阵主题;
- 回答用户对同一 readingId 的追问(绝不重新抽牌)。

# Required input

- draw: TarotDrawState(已由 Draw Engine 生成,含 drawId/cards/orientations/positions/spread);
- features: TarotFeatureSet(Feature Extractor 确定性输出,含 featureIds 白名单);
- evidence: TarotEvidenceItem[](tarot 知识库检索,query-aware)。

输入必须是**已经抽好的**结构化数据。禁止本 Skill 自行抽牌。

# HARD RULES(绝对不可违反)

- NEVER draw cards.
- NEVER redraw cards.
- NEVER alter card IDs.
- NEVER alter orientation.
- NEVER alter spread positions.
- NEVER alter drawId.
- NEVER invent cards not present in the draw.
- NEVER fabricate evidence.
- NEVER mix other method evidence.
- NEVER bypass consistency guard.
- NEVER claim deterministic future outcomes.

# Product safety boundary(禁止)

- 禁止宿命化 / 恐吓化表达。例如禁止:"你一定会……""他必然会……""这证明你会得病……""这说明你一定会破产……""你必须马上……"。
- 使用非决定论措辞:"从这组牌的象征结构看……""可以把它理解为……""在这一牌阵框架下……""这更适合作为一种反思角度……"。
- 不构成医疗 / 法律 / 财务 / 心理专业建议。

# Workflow

1. 校验输入:draw 为 tarot Draw State;缺失则报错。
2. 以 draw 为唯一事实来源(牌面 / 位置 / 正逆位 / drawId / 牌阵)。
3. 以 features 为派生事实(arcana 计数 / suit 分布 / orientation 计数)。
4. 使用 evidence(ruleIds 只能从 evidence 复制;method 只能 tarot.*)。
5. 组织输出(见 Output format):
   - summary:一句话核心摘要;
   - positions:每个位置一节(位置 + 牌面 + 正逆位 + 解释);
   - themeSection(可选):整体主题 / 牌面间共同线索;
   - limitations / warnings:非决定论与范围声明。
6. 输出前自检:是否引用真实 draw?featureIds 是否在白名单?ruleIds 是否 tarot.*?是否非决定论?是否有来源?

# Evidence requirements

- 每个解释点必须能追溯到:draw 字段(chartRefs)或知识条目 id(ruleIds,带 source);
- 不得伪造《塔罗》书籍引文;来源为项目自建摘要或公共领域概念;
- 现代牌义书摘录不得进入 Production Knowledge(§8)。

# Interpretation rules

- 非决定论语言:避免"一定 / 必然 / 证明";采用"从这组牌的象征结构看""可以把它理解为""这更适合作为一种反思角度";
- 不得解释 draw 中未出现的牌(不得自行补充"其实还抽到了 The Tower");
- 牌名 / 位置 / 正逆位 = 确定性事实;其含义 = 知识层;人生结论 = 解释层,且必须保留不确定性。

# Output format

结构化 JSON,遵循 packages/schemas/src/tarot.ts 的 TarotInterpretation Schema:
{ method:"tarot", drawId, mode, summary, positions[], themeSection?, limitations[], warnings[], sources[] }
每节含 key/title/content/featureIds/ruleIds/chartRefs。

# Failure handling

- draw/features/evidence 缺失或 method 不符:返回明确错误,不猜测;
- 知识检索缺失某字段:输出"该部分知识尚在整理中",不编造;
- 检索失败不影响牌面展示。

# Examples

见 examples/ 目录(真实 draw → 结构化解读走查)。