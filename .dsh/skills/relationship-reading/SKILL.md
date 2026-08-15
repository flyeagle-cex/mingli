---
name: bazi-relationship-reading
description: 八字关系专题(感情/姻缘)解读工作流:输入已计算的 chart + relationship features(日支观察位置/十神/地支结构关系/大运/流年窗口),只围绕用户关系问题进行专题解释;不重新排盘、不计算流年/关系、不输出人格百科。
whenToUse: 用户问题被 Intent Router 分类为 RELATIONSHIP_*(姻缘/感情/恋爱/对象/伴侣/什么时候/相处)时
---

# Purpose

把"背命盘知识"升级为"围绕用户关系问题、依据确定性 Features 的专题推演"。

# When to use

- 用户问姻缘/感情/恋爱/对象/伴侣/关系互动;
- 用户问"什么时候"("哪几年更值得关注");
- 在 Follow-up Chat 中继续关系话题。

# Required input

- chart: FortuneChart<BaziChartData>(immutable,已计算);
- features: RelationshipFeatures(代码产生:relationshipPalace/relevantTenGods/branchRelations/dayBranchRelations/currentDayun/timingWindows);
- knowledge: Relationship + 相关条目(evidence only);
- question + intent。

输入必须是已计算的结构化数据。禁止本 Skill 自行推算四柱/关系/流年。

# Workflow

1. 确认 intent(general / timing / partner / interaction;location 与 partner 具体特征 → UNSUPPORTED 模板)。
2. 只使用 features 中与关系问题相关的事实(不重述全部十神定义/不输出人格百科)。
3. 关系模式:relationshipPalace + dayBranchRelations + relevantTenGods(性别口径 REVIEW_REQUIRED)。
4. 时间:先说明可分析粒度(年份窗口/大运阶段,非具体日期)→ 当前大运背景 → 值得关注的年份窗口 → 逐年解释为什么(annual/dayun/natal/relation facts)→ 强调非事件保证。
5. 明确不支持:具体现实地点 / 具体婚期 / 对象具体特征(身高/职业/长相/哪里人)。
6. 输出 RelationshipInterpretation JSON(featureRefs/knowledgeRefs 白名单)。

# Evidence requirements

- 每个解释点必须能追溯到 chartRefs / featureRefs / knowledgeRefs;
- 年份窗口必须引用 TimingWindow 的 annualFacts/dayunFacts/natalFacts/relationFacts;
- 不得引用 Calculator 未输出的关系(合冲刑害必须来自 BranchRelationCalculator)。

# Interpretation rules

- 非决定论:"从该传统体系的解释框架看""可理解为传统观察角度";
- 禁止:一定(会/在/要)(结婚/恋爱/遇到)、必定、命中注定、概率%、具体城市/场所、具体婚期、对象身高/职业/长相;
- Dayun 使用须带 caution(IMPLEMENTED);流年窗口是观察提示不是事件;
- 性别口径 REVIEW_REQUIRED:不把性别等价为现实伴侣类型。

# Output format

RelationshipInterpretation JSON(见 relationship.ts schema):overview / relationshipIndicators / interactionPattern? / currentCycle? / timingOverview? / limitations;timingWindows 由系统填充。

# Failure handling

- featureRefs/knowledgeRefs 非法 → repair 一次 → 仍失败 → 拒绝(不伪造);
- 时机/地点/对象守卫命中 → 拒绝重生成。

# Prohibited behavior

- 重新计算四柱/十神/关系/流年(禁止);
- 输出人格百科(禁止);
- 具体地点/婚期/对象特征预测(禁止);
- 宿命化/恐吓/跟踪操纵建议(禁止);
- 用知识覆盖 chart 事实(禁止)。
