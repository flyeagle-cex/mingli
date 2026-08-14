# knowledge/bazi — 八字知识层

> 本目录为 Stage 4 建立的确定性知识层:来源注册 + 规范知识条目(Markdown+frontmatter)+ 检索映射。
> Calculator 负责盘是什么;Knowledge 负责规则与知识是什么;LLM(Stage 5)负责组织成自然语言。

## 目录

- SOURCES.md — 来源注册表(APPROVED/RESEARCH_ONLY/BLOCKED/UNKNOWN)
- entries/ — 知识条目(basics/stems/branches/wuxing/shishen/relations/calendar/dayun)
- 检索与映射:packages/knowledge-core(纯 TS,确定性检索,无数据库/向量)

## 条目状态

- VERIFIED:明确规则依据 + 明确来源 + 与 Calculator/传统规则一致
- REVIEWED:有可靠来源,尚未多源核验
- DRAFT:待人工复核(默认不进 Stage 5 上下文)

## 原则

- 无伪造古籍引用;无决定论表达;不保存整书/现代电子版;
- 每条正式条目至少 1 个 APPROVED 来源;
- 知识失败不影响 Calculator。
