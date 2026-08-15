# ADR-011:地支关系与流年口径冻结 + 关系专题域边界

- 状态:已接受(2026-08-14,Stage 5-C)
- 关联:ADR-009(Calculator 契约)、ADR-010(年界=立春)、packages/method-core/src/bazi/relations.ts、packages/method-core/src/bazi/liunian.ts、packages/interpretation-core/src/domain/

---

## 背景

Stage 5-C 引入关系专题(姻缘/感情)。专题依赖两类新的确定性计算:地支结构关系(六合/六冲/三合/三会/刑/害/破)与流年(liunian)干支及与原局的关系。这两类内容在传统体系中有多种流派口径(如合化与否、流年是否按立春换年、是否计入流月),若不确定边界,LLM 会自行推导或在解读中引入未计算事实。本 ADR 冻结 V1 口径并划定关系专题的域边界。

## 决策(V1 口径,冻结)

### 地支结构关系(§18-19)

| 项 | 冻结口径 |
|---|---|
| 关系类型 | 六合(子丑…)、六冲(子午…)、三合(申子辰…)、三会(寅卯辰…)、刑(寅巳申…;自刑需同支出现 ≥2 次)、害(子未…)、破(子酉…) |
| 语义 | 结构存在性:仅输出"哪些地支之间存在何种结构关系"(status='structural') |
| 合化 | 不支持:不判定合化成败/化气(§18 明令;LLM 也不得自行判断) |
| 关系对象 | 四柱地支两两、流年支 vs 四柱支、流年支 vs 当前大运支(§21);目标支与流年支相同者跳过 |
| 对称性 | 关系对按排序后输出(AB 与 BA 一致),避免方向歧义 |
| 来源 | 传统地支关系结构表(RELATION_RULE_SOURCE);每条带 ruleId(如 bazi.relation.liuhe)与 sourceRef |

### 流年(liunian,§22-23)

| 项 | 冻结口径 |
|---|---|
| 年界 | 立春换年(与 ADR-010 年柱口径一致);liunianGanzhi(y) 取 y 年 2 月 6 日 12:00 的八字年柱(立春最晚不迟于 2 月 5 日,规避交节当日时刻问题) |
| 窗口 | 默认 [当前年-1, 当前年+10](有界,§22) |
| 输出 | 年度干支 + 与原局四柱/日支的结构关系 + 与当前大运支的关系(仅结构存在性,不含合化) |
| 语义 | 年度干支 ≠ 事件(§23);流年关系是"值得观察的时间窗口",不构成吉凶或事件预测 |
| 对拍 | 立春年界与 ADR-010 一致;结构关系独立 Ground Truth 对拍待后续补充(记录为已知限制) |

### 关系专题域边界(§10/§24-31/§35)

| 边界 | 规则 |
|---|---|
| 日支观察位置 | 日支(dayBranch)作为传统关系观察位置(relationshipPalace),是文化标签,非科学事实(§10) |
| 十神与性别映射 | 男妻财/女官杀的性别星映射为 REVIEW_REQUIRED,不得作为绝对断言(§35) |
| 时机 | 只输出"年份窗口 + attentionLevel(low/medium/high) + evidenceStrength(limited/moderate/strong)",无概率、无具体日期、无婚期保证(§26) |
| 地点 | 不支持预测具体相遇地点/城市(§29) |
| 对象特征 | 不支持预测对象具体特征(身高/职业/长相/哪里人等,§30) |
| 未被计算的概念 | 格局/喜用神/神煞/流年吉凶/真太阳时等不得出现,即便以否定或教学形式(§123) |
| 地支藏干 | 不得列举地支藏干(如"辰中藏有戊乙癸");Calculator 未输出藏干 |

## 规则落地

- calculateBranchRelations(branches) / relationBetween(a,b) / relationsEvidence(rels)(method-core/src/bazi/relations.ts)。
- liunianGanzhi(year) / calculateLiunian(chart, {fromYear,toYear})(method-core/src/bazi/liunian.ts)。
- extractRelationshipFeatures(chart)(interpretation-core/src/domain/features.ts):日支观察位置/十神(REVIEW_REQUIRED)/时机窗口(attention+evidence)。
- runRelationshipAnalysis + relationshipGuards(interpretation-core/src/domain/relationship.ts):守卫拒绝 婚期/地点/对象特征/藏干/未支持概念。
- LLM 只解释,不计算(§12):relations/liunian 全部来自 Calculator;解读 prompt 中明确"不得新增 Calculator 未输出的事实"。

## 后果

- 关系解读的时间信息只到"年份窗口"粒度,不承诺具体日期/概率/婚期。
- 关系/流年口径冻结后,后续若需合化判定、流月、具体日期等,须新 ADR 并重新对拍。
- LLM 输出经守卫 + 白名单双重校验(§49/§52-53);守卫失败先修复重试一次,再失败则拒绝输出。
- 评价指标:Timing Overclaim Rate = 0、Location Hallucination = 0、Relations False Claim = 0(§84-89)。
