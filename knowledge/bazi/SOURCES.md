# knowledge/bazi — 来源注册表(Source Registry)

> 状态定义:APPROVED(可进入正式知识构建)/ RESEARCH_ONLY(仅研究参考,不得复制全文或大段译文)/ BLOCKED(禁止)/ UNKNOWN(未知)。
> 原则:来源许可不明确不得直接进入正式知识库;现代点校/译文/电子书版权与仓库许可证独立。

| id | title | type | license | copyright_status | status | allowed_usage | checked_at | notes |
|---|---|---|---|---|---|---|---|---|
| source-pd-classics-concepts | 公版古籍基础概念(渊海子平/三命通会/滴天髓 等原典的结构性概念) | public-domain-classics | public-domain(原典) | 原典公版;未使用现代点校/译文文本 | APPROVED | structure-reference, rule-reference | 2026-08-14 | 仅保存自写结构化摘要;无原文摘录、不保存整书、不使用现代出版版本 |
| source-bazi-calculator | 本项目八字 Calculator 确定性规则 | project-rule | project-internal | 项目自产 | APPROVED | rule-reference | 2026-08-14 | 五行/十神/日界/时柱/大运等确定性映射与冻结口径(与 ADR-009/010 一致) |
| source-adr-009 | ADR-009(Calculator 契约) | project-adr | project-internal | 项目自产 | APPROVED | convention-reference | 2026-08-14 | 年=立春/月=节气/输出契约 |
| source-adr-010 | ADR-010(日界与晚子时) | project-adr | project-internal | 项目自产 | APPROVED | convention-reference | 2026-08-14 | 00:00 换日/晚子时口径 |
| source-lunar-javascript | lunar-javascript@1.7.7 | calculator-library | MIT(已核实) | MIT | APPROVED | rule-reference | 2026-08-14 | 历法/节气/干支计算依据(见 THIRD_PARTY.md) |
| source-bazi-skill | jinchenma94/bazi-skill | github-skill | 推定 MIT,未核实 | 未知 | RESEARCH_ONLY | architecture-reference | 2026-08-14 | 沙箱无法核验 GitHub;仅作架构/规则参考,不复制任何内容 |
| source-bazi-ziwei-skill | dzcmemory-web/bazi-ziwei-skill | github-skill | 待核实 | 未知 | RESEARCH_ONLY | architecture-reference | 2026-08-14 | 同上;不复制 |
