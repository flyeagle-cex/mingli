# STAGE 4 REPORT — Bazi Knowledge / Skill / Evidence Layer

> 日期:2026-08-14
> Harness 模式:PTC 模式(来源审查 → 规范条目 → mapping/检索 → Context → UI 原型)
> 分支:stage4-bazi-knowledge(基于 stage3b-pass = 5dd159c)
> 决策依据:ADR-009/010、STAGE3_A/B_REPORT、SKILL_SPEC、KNOWLEDGE_SPEC、TEST_STRATEGY

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE5**

> 真实命盘 → Knowledge Mapping → Knowledge Retrieval → KnowledgeContext 链路稳定;来源逐条许可审查完成;63 条规范条目(52 VERIFIED + 11 REVIEWED)覆盖 Calculator 核心字段(五行 5/5、十神 10/10、天干 10/10、地支 12/12、大运 5/5);无 LLM/Embedding/Vector DB/数据库;Calculator 回归全绿。
>
> 保留 Warning:① 公版古籍无原文摘录(仅自写结构化摘要,原文核验待后续);② bazi-skill/bazi-ziwei-skill 许可证未核验 → RESEARCH_ONLY;③ 沙箱 dev server/vitest 不可用(浏览器/API 联调待正常环境)。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage3b-bazi-verification(HEAD = 5dd159c = stage3b-pass) |
| 新分支 | stage4-bazi-knowledge |
| 历史 tag | stage0-pass … stage3b-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. Knowledge Architecture

```text
Calculator(FortuneChart<BaziChartData>,四柱/五行/十神/大运 VERIFIED/IMPLEMENTED)
  ↓
Knowledge Mapping(mapChartToKnowledgeRefs:chart 字段/值 → KnowledgeId[] + reason)
  ↓
Knowledge Registry(knowledge-core:63 条目 + 7 来源,Markdown+frontmatter 加载)
  ↓
Deterministic Retrieval(by id / topic / tags / method;无向量/数据库)
  ↓
KnowledgeContext(chartReferences + entries + sources + coverage + warnings)
  ↓
Stage 5 LLM 输入准备(默认排除 DRAFT;entries ≤ 12 长度控制)
```

依赖方向:apps/web → knowledge-core → schemas;knowledge-core 为纯 TS(无 React/Next/数据库);Knowledge 消费 Calculator 输出,不反向影响(§53 合规)。

## 4. Source Registry(knowledge/bazi/SOURCES.md)

| 状态 | 数量 | 说明 |
|---|---|---|
| APPROVED | 5 | source-pd-classics-concepts / source-bazi-calculator / source-adr-009 / source-adr-010 / source-lunar-javascript |
| RESEARCH_ONLY | 2 | jinchenma94/bazi-skill、dzcmemory-web/bazi-ziwei-skill(许可证未核验,仅架构参考,不复制) |
| BLOCKED | 0 | — |
| UNKNOWN | 0 | — |

- 每条来源记录:id/title/type/license/copyright_status/status/allowed_usage/checked_at/notes(§11 合规)。
- 验证:APPROVED/REVIEWED/VERIFIED 条目不得引用 BLOCKED 来源;RESEARCH_ONLY 来源未被任何正式条目引用(verify-bazi-knowledge 断言)。

## 5. License Review

| 资料 | 结论 | 处置 |
|---|---|---|
| jinchenma94/bazi-skill | 许可证为 registry 推定 MIT,沙箱无法核验 | RESEARCH_ONLY(不复制任何内容;架构/规则参考) |
| dzcmemory-web/bazi-ziwei-skill | 同上 | RESEARCH_ONLY |
| 公版古籍(渊海子平/三命通会/滴天髓 等原典) | 原典公版;现代点校/译文/电子书版权独立 | APPROVED(仅自写结构化摘要;无原文摘录、不保存整书、不使用现代版本) |
| 其它 registry 八字候选(china-testing/khzhg/richard3153/nihe0909/yuhr123) | license unknown/未核实 | 未采用 |
| lunar-javascript@1.7.7 | MIT(已核实) | APPROVED(历法/节气依据) |

## 6. Knowledge Schema

```ts
interface KnowledgeEntry {
  id: string;              // 稳定 KnowledgeId,如 bazi.shishen.zhengguan
  method: 'bazi'; topic: string; title: string;
  status: 'verified' | 'reviewed' | 'draft' | 'blocked';
  tags: string[]; sources: string[];   // 来源 ID(须存在 Registry)
  summary: string;                     // Light 层
  professionalExplanation?: string;    // Professional 层
  rules?: string[]; cautions?: string[];
}
interface KnowledgeSource { id; title; type; license; copyrightStatus; status; allowedUsage[]; checkedAt; notes? }
interface KnowledgeRef { id; relation: 'definition'|'rule'|'context'|'caution'; reason: string }
interface KnowledgeContext { method: 'bazi'; chartReferences; entries; sources; coverage; warnings }
```

存储:Markdown + frontmatter(knowledge/bazi/entries/<topic>/<id>.md),零依赖最小解析器(knowledge-core/src/frontmatter.ts);可读/可版本管理/可检索/可附来源(§18-19 合规)。

## 7. Knowledge Coverage(§41)

| 主题 | 覆盖 |
|---|---|
| basics(八字/四柱/日主/五行/阴阳/干支/节气月/时辰) | 8/8 |
| stems(10 天干) | 10/10 |
| branches(12 地支) | 12/12 |
| wuxing(木火土金水) | 5/5 |
| shishen(十神全 10) | 10/10 |
| relations(五合/冲/六合/六冲/三合/三会/刑/害/破) | 9/9 |
| calendar(节气切月/年界/日界晚子时/时辰) | 4/4 |
| dayun(方向/起运/周期/年龄/性别) | 5/5 |
| 合计 | **63 条** |

## 8. Entry Counts(§22-23)

| 状态 | 数量 | 说明 |
|---|---|---|
| VERIFIED | 52 | 有明确规则依据 + 明确来源 + 与 Calculator/传统规则一致(五行/十神/天干地支/历法/大运/部分基础) |
| REVIEWED | 11 | 有可靠来源,尚未多源核验(基础概述 2 + 地支关系 9) |
| DRAFT | 0 | 无(未确认内容未入库,避免凭常识补全,§22) |
| BLOCKED | 0 | — |

## 9. Calculator → Knowledge Mapping

- mapChartToKnowledgeRefs(chart):fourPillars → 四柱/日主/节气月/日界/时辰基础;fiveElements(distinct>0)→ 对应五行条目;tenGods(distinct)→ 对应十神条目;dayun 存在 → 方向/起运/周期/年龄。
- 每条引用带 reason(如 tenGod = 正官),可解释选中原因(§34 合规)。
- 未知值(如未知十神)→ warning(knowledge coverage missing),非致命(§52 合规)。
- 长度控制:引用 ≤ 24;Context entries ≤ 12(§62 合规)。
- 禁止在 React 组件硬编码 KnowledgeId(§28 合规)。

## 10. Retrieval

- getKnowledgeById(id) / getKnowledgeByIds(ids) / searchKnowledge({method, topic, tags, status, excludeDraft, limit});
- 全部确定性检索;无 pgvector/Embedding/数据库(§29/§31/§32/§81 合规)。
- KnowledgeBase 单例缓存(API 路由复用)。

## 11. KnowledgeContext(Stage 5 输入准备)

- buildKnowledgeContext(kb, chart) → { method, chartReferences[], entries[], sources[], coverage{}, warnings[] };
- 默认排除 DRAFT(§92);引用可解释(reason);长度受控;来源元数据随附。
- API:POST /api/knowledge/bazi/context(输入同 Calculator;知识失败 → 500,UI 侧盘面不受影响)。

## 12. Evidence Integration(§59)

- UI「依据」区明确分区:Calculator Evidence(为什么算出来,chart.evidence)与知识条目(Knowledge)(这个值传统上如何理解,检索结果);
- Calculator Evidence 与 Knowledge 继续分离(§26 合规)。

## 13. Skill Preparation(§65-69)

- skills/bazi/core-reading/SKILL.md(流程定义,Stage 5 由 LLM 执行):输入 = 已计算 FortuneChart + KnowledgeContext;workflow / evidence requirements / interpretation rules(非决定论)/ output format / prohibited behavior(不重算盘、不虚构引文、不用知识覆盖事实);
- 已同步 scripts/sync-skills.mjs → .dsh/skills/core-reading(DSH 可发现);
- 未调用 LLM;无 system-prompt.md(§70 合规)。

## 14. Copyright / Licensing(§43-45)

- 使用:项目自产确定性规则、公版古籍结构性概念(自写摘要)、ADR、lunar-javascript(MIT);
- 排除:现代教材/付费讲义/版权不明电子书;
- 研究-only:jinchenma94/bazi-skill、dzcmemory-web/bazi-ziwei-skill(不复制);
- 无伪造古籍引文;无整书/大段现代译文入库(§13/§14 合规)。

## 15. Conflict Handling(§72-74)

| 项 | 结果 |
|---|---|
| conflicting rules found | 3(地支相刑的组合取义、天干五合/地支六合的合化条件、晚子时流派) |
| resolved | 1(晚子时:ADR-010 已冻结,条目按冻结口径表述) |
| unresolved(记录) | 2(合化条件、刑的取义 → 条目 cautions 中标注存在流派差异,状态 REVIEWED,未擅自选流派) |
| excluded | 神煞/格局/喜用神/断语等(未建立条目,§7 合规) |

## 16. UI Changes(§57-60)

- 八字页专业命盘「依据」区升级:Calculator Evidence(原有)+ 知识条目(新增,可展开 details/summary,含 Light summary / Professional / rules / cautions / 状态);
- 知识检索失败 → 显示知识检索暂不可用,盘面仍为真实计算(盘面不受影响);
- 轻解读/对话仍 Mock;未做完整百科页(§58 合规);命盘旁不堆叠 citation(§60 合规)。

## 17. Validation

| 检查 | 结果 |
|---|---|
| npm run lint | ✅ 0/0 |
| npm run typecheck(web/knowledge-core/method-core/schemas/ui) | ✅ PASS |
| npm run build(含 /api/knowledge/bazi/context 路由) | ✅ PASS |
| verify-skeleton.mjs | ✅ 7/7 |
| verify-schema-gate.mjs | ✅ 6/6 |
| verify-bazi-calculator.mjs | ✅ 18/18(Stage 3-A 回归) |
| verify-bazi-golden.mjs | ✅ 130 PASS / 0 FAIL / 1 SKIP(Stage 3-B 回归) |
| verify-bazi-dayun.mjs | ✅ 14/14(Stage 3-B 回归) |
| verify-bazi-knowledge.mjs | ✅ 16/16(Entry/Source/唯一ID/BLOCKED拒绝/mapping场景/检索/Context/覆盖率/未知值) |
| git diff --check | ✅ 干净 |
| npm test(vitest) | ⚠️ 沙箱 spawn EPERM(已知) |

## 18. Existing Warnings(继续有效)

1. Dayun Ground Truth Gap(起运独立数值对拍待补,Dayun=IMPLEMENTED)。
2. 沙箱:标准 next build 静态导出 / dev server / vitest 不可用(spawn EPERM)→ API 联调与浏览器验收需正常环境。
3. 浏览器视觉验收后补(375/768/1440 + reduced-motion)。
4. 大六壬流派 ADR-008 预留,未触碰。

## 19. New Warnings(本阶段)

1. 知识原文核验待补:公版古籍仅自写结构化摘要,关键引文核验/多源复核待后续(REVIEWED 条目占比 11/63)。
2. 来源许可缺口:bazi-skill / bazi-ziwei-skill 许可证未核验(RESEARCH_ONLY),如后续需要其内容须先完成 license 核验。
3. 合化/刑等流派差异未冻结:条目以 cautions 记录差异,未擅自选流派(§73 合规);如进入解释需先 ADR。
4. relations 类知识(六合/六冲等)Calculator 尚未计算,仅知识存在(§39/§40 合规,Stage 5 不得解释 Calculator 未算内容)。

## 20. Scope Check

| 禁止项 | 状态 |
|---|---|
| LLM / OpenAI / DeepSeek / Prompt 生成 | ✅ 未接入 |
| Embedding / pgvector / Vector DB / 数据库 | ✅ 未接入(纯确定性检索,文件版本控制) |
| 真实 AI Interpretation / Chat | ✅ 仍 Mock |
| 其它方法知识(ziwei/liuyao/qimen/astrology/tarot/liuren) | ✅ 未建立(仅 bazi;Schema 可复用) |
| 流年/流月/神煞/格局/喜用神/断语 | ✅ 未建立条目 |
| 真太阳时 | ✅ 未实现(继续拒绝) |
| 复制未授权资料(整书/大段译文/扫描件) | ✅ 未发生(仅自写摘要) |

---

## Checkpoint

```text
stage4-pass(annotated)
message: Stage 4 Bazi knowledge and evidence layer passed with warnings — ready for Stage 5
```

**完成。停止。不得自动开始 Stage 5(LLM Provider / Prompt / AI Interpretation / Chat / Embedding)。**
