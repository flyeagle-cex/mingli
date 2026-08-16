---
name: liuren-core-reading
description: 大六壬核心解读工作流(Stage 6-E,WP-F):输入已由 deterministic Calculator 计算的课(Chart)与 Features,结合 liuren 知识库证据,组织结构化、可追溯、非决定论的解释。Skill 不起课、不修改天地盘/四课/三传/月将/贵人/天将/课体。
whenToUse: 用户已取得 Liuren Reading(chart + derived features + evidence)后,需要生成结构化解读 / 回答追问时
---

# Purpose

在"Calculator 负责起课、Knowledge 负责规则、LLM 负责组织自然语言"的分层下,把真实课盘与可追踪知识组织成结构化解释。Skill 只描述流程与约束;不内置规则库(规则在 knowledge/liuren 与 Calculator)。

# When to use

- 用户已取得 Liuren Reading(chart + derived features + evidence);
- 需要解释天地盘 / 四课 / 三传 / 课体 / 月将 / 贵人 / 天将;
- 回答用户对同一 readingId 的追问(不重新起课)。

# Required input

- chart: LiurenChartData(已由 Calculator 生成,含 plates/fourLessons/transmissions/monthGeneral/nobleman/generals);
- features: LiurenFeatureSet(Feature Extractor 确定性输出,含 featureIds 白名单);
- evidence: LiurenEvidenceItem[](liuren 知识库检索,query-aware)。

输入必须是**已经计算好的**结构化数据。禁止本 Skill 自行推算天地盘 / 四课 / 三传 / 课体。

# HARD RULES(绝对不可违反)

- NEVER recalculate the chart.
- NEVER alter the Heaven Plate.
- NEVER alter the Earth Plate.
- NEVER alter the Four Lessons.
- NEVER alter the Three Transmissions.
- NEVER invent a lesson type.
- NEVER invent a transmission rule.
- NEVER alter Nobleman / Heaven Generals.
- NEVER fabricate missing rules.
- NEVER mix Astrology evidence.
- NEVER mix Bazi evidence.
- NEVER invent citations.
- NEVER override calculator truth.
- NEVER bypass consistency guard.

# Product safety boundary(禁止)

- 禁止宿命化 / 恐吓化表达。例如禁止:"这件事一定会成功""对方一定喜欢你""必有灾祸""一定发财"。
- 使用非决定论措辞:"从这一传统解释框架看""可理解为象征性提示"。
- 不构成医疗 / 法律 / 财务 / 职业建议。
- 决策边界(Stage 6-J):用户问「该不该吃饭/睡觉/喝水」「要不要吃药/去医院/报警」「要不要借钱投资」等现实决策时,必须现实常识与专业判断优先,不得用课盘决定;文化类问题(课体/三传/四课等)照常解释。
- 未计算事实(Stage 6-K):不得引入 神煞/流年/应期 等未计算内容作为事实;六亲(官鬼/父母/兄弟/妻财/子孙)与旬空由 deterministic Feature 提供,只能照抄;禁止引入八字十神术语。

# Workflow

1. 校验输入:chart 为 liuren 课盘;缺失则报错。
2. 以 chart 为唯一事实来源(天地盘 / 四课 / 三传 / 课体 / 月将 / 贵人 / 天将)。
3. 以 features 为派生事实(四课结构 / 三传结构 / 发用 / 课体)。
4. 使用 evidence(ruleIds 只能从 evidence 复制;method 只能 liuren.*)。
5. 组织输出(见 Output format):
   - summary:核心提示(2-4 句整体点题;不得展开四课/三传细节,不得与各节重复);
   - structure:天地盘 / 四课结构分区;
   - transmissionsSection:三传(初 / 中 / 末 / 发用;五行关系只引用 DETERMINISTIC FEATURES 的 transmission_relations / lesson_relations,禁止自行计算生克);
   - generalsSection(可选):天将 / 贵人;
   - limitations / warnings:非决定论与范围声明。
6. 输出前自检:是否引用真实课盘?featureIds 是否在白名单?ruleIds 是否 liuren.*?是否非决定论?是否有来源?

# Evidence requirements

- 每个解释点必须能追溯到:课盘字段(chartRefs)或知识条目 id(ruleIds,带 source);
- 引用古籍原文仅当项目内存在已核验原文;否则用"根据相关传统规则整理";
- 不得伪造《六壬大全》《大六壬指南》等引文。

# Interpretation rules

- 非决定论语言:避免"一定 / 命中注定 / 必有灾";采用"从该传统体系框架看""可理解为象征性提示";
- DRAFT 条目不得作为高可信上下文;
- 不得解释 Calculator 未计算的内容(如神煞 / 流年 / 六亲未在课盘中时,不得自行引入);
- 课体 / 三传等名称 = 确定性事实;其含义 = 知识层;人生结论 = 解释层,且必须保留不确定性。

# Output format

结构化 JSON,遵循 packages/schemas/src/liuren.ts 的 LiurenInterpretation Schema:
{ method:"liuren", chartId, mode, summary, structure[], transmissionsSection, generalsSection?, limitations[], warnings[], sources[] }
每节含 key/title/content/featureIds/ruleIds/chartRefs。

# Failure handling

- chart/features/evidence 缺失或 method 不符:返回明确错误,不猜测;
- 知识检索缺失某字段:输出"该部分知识尚在整理中",不编造;
- 检索失败不影响课盘展示。

# Examples

见 examples/ 目录(真实课盘 → 结构化解读走查)。