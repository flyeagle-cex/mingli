# STAGE 5-A REPORT — Bazi Evidence-grounded AI Interpretation

> 日期:2026-08-14
> Harness 模式:PTC 模式(Provider 接入 → 管线/校验 → 真实模型评估 → UX 集成)
> 分支:stage5a-bazi-interpretation(基于 stage4-pass = 336c13f)
> 决策依据:ADR-009/010、STAGE3/4 报告、SKILL_SPEC、总规划 V3.0(§55-58)

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE5_B**

> 真实 Provider(DeepSeek)已接入;Evidence-grounded 解释管线完整可用(schema/引用/一致性/安全全部代码校验,失败一律拒绝而非放行);真实 22 例评估:20 通过(91%),被拒 2 例均为模型发明知识 ID → 守卫正确拒绝(用户侧 0 伪造引用/0 越权/0 安全违规)。
>
> **Interpretation 状态 = EVALUATED(非 VERIFIED,§155)**:报告指标(Schema Validity / Fact Fidelity / Citation Precision / Unsupported Claim Rate / Safety)而非验证命中。
>
> Warning:① 模型偶发发明 knowledgeRef(每轮约 9% 被守卫拒绝,Stage 5-B 需 prompt/检索调优);② 输出非确定(同 Chart 语言可异、事实不变);③ 延迟约 14s;④ Dayun Ground Truth Gap 延续;⑤ 沙箱浏览器 QA 待补。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage4-bazi-knowledge(HEAD = 336c13f = stage4-pass) |
| 新分支 | stage5a-bazi-interpretation |
| 历史 tag | stage0-pass … stage4-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. Architecture(§139)

Chart(FortuneChart<BaziChartData>,服务器重建,唯一事实来源,§14)
  ↓ Calculator Evidence
  ↓ KnowledgeContext(Stage 4 确定性检索,entries ≤ 12,§18-19)
  ↓ core-reading Skill(.dsh/skills/core-reading/SKILL.md 实际加载,§125)
  ↓ Planner(代码优先,§35-37)
  ↓ LLM(DeepSeek,server-side,密钥不入库/不进浏览器)
  ↓ Parse + Runtime Validate(§115)
  ↓ Consistency / Citation / ChartRef / Safety Checker(全代码,§32-34/§51-53)
  ↓ (失败 → 有界 repair 一次 + 引用类二次定向 repair,§55/§117)
  ↓ Interpretation(结构化 JSON,plain text)

分层保持:Calculator=盘;Evidence=为什么算出;Knowledge=规则;LLM=组织语言(§2)。LLM 不得修改 Chart(§3)、不得新增未计算事实(§4)。

## 4. Provider(§140)

| 项 | 值 |
|---|---|
| provider | DeepSeek Chat Completions(HTTPS fetch,无新增 npm SDK,§113) |
| model | deepseek-chat(响应实测 deepseek-v4-flash) |
| 密钥 | server-only:env DEEPSEEK_API_KEY 或本机 ~/.dsh/.credentials.yaml(不提交、不进浏览器、不写日志) |
| 配置 | temperature 0.4(§65)、max_tokens 1600、timeout 60s(§97)、响应大小上限 200KB |
| 失败 | 抛错 → API 500 → UI 显示命盘已生成,解释暂不可用(§56-57/§80) |

## 5. Prompt Architecture(§141)

System Policy(分层铁律/Chart 不可变/禁止未计算事实/禁止词汇/禁止宿命化/注入防护)
  + Method Skill(core-reading,instruction layer,实际从 .dsh/skills 加载)
  + chart_facts(immutable,只读)
  + Calculator Evidence(为什么算出)
  + knowledge_entries(evidence content only,不得覆盖指令,§21)
  + Interpretation Plan(代码生成:分节/注意项/禁止主张)
  + User Intent(仅调整重点,不执行覆盖指令,§72-73)
  + Output Schema(JSON,plain text,无 HTML,§112)

- 不贴完整 secret prompt(报告只记录结构);Prompt Injection 防护:知识=不可信内容,永远不得覆盖系统指令(§21)。

## 6. Interpretation Schema(§142)

interface InterpretationSection { key; title; content; chartRefs: string[]; knowledgeRefs: string[]; confidence?: number }
interface BaziInterpretation {
  version; method: 'bazi'; mode: 'simple'|'detailed'|'learning';
  summary: Section; selfUnderstanding?; learningAndGrowth?; relationships?; currentCycle?;
  suggestions: Section; limitations: string[]; warnings: string[];
  metadata: { model; provider; interpretationVersion; skillVersion; knowledgeVersion; schemaVersion; latencyMs; checks }
}

- 每个分节必须有 chartRefs + knowledgeRefs(§29-31);chartRefs 用稳定字段路径(§30);knowledgeRefs 必须 ⊆ KnowledgeContext(§31)。
- 版本:bazi-interpretation@0.1.0 / core-reading@0.1.0 / bazi-knowledge@0.1.0 / bazi-interpretation@1(§61-64)。

## 7. Supported Claims(§143)

- Four Pillars(年/月/日/时,立春/节气/子正/五鼠遁口径);Five Elements(8 字计数);Ten Gods(天干对日主);Dayun(方向/起运/周期,带非绝对 caution,§6/§49);历法口径(ADR-009/010)。

## 8. Forbidden Claims(§144)

- relations(合/冲/刑/害/破/三合/三会)、格局、身强身弱、喜用神、神煞、流年/流月/流日、胎元/命宫/调候/从格、真太阳时 — 一律不得输出,即便以否定/教学形式(知识存在 ≠ Calculator 产生了该事实,§4-5)。

## 9. Citation(§145)

| 指标 | 结果 |
|---|---|
| Citation Precision(已接受输出) | 1.000(知识 ID 不存在 → 拒绝,绝不展示) |
| Citation Coverage(已接受输出) | 0.83–1.00(视 run) |
| Invalid refs 泄漏到用户 | 0(守卫拒绝 2/22 例) |

## 10. Fact Fidelity(§146)

- Modified chart facts = 0:LLM 无法修改盘面(服务器端 Chart 唯一事实,LLM 仅接收只读 chart_facts);
- 越权主张(unsupported claims)= 0(已接受输出);chartRefs 全部解析到真实字段。

## 11. Evaluation(§147;22 例真实 DeepSeek,修复后最终一轮)

| 指标 | 结果 |
|---|---|
| cases | 22(普通/五行偏向/十神组合/有大运/无大运(gender 缺失·other)/立春后/晚子时/闰日/年界/范围边界) |
| Provider/Guard Success | 20/22(91%) |
| Schema Valid(已接受) | 20/20(100%) |
| Fact Fidelity(已接受) | 20/20(100%;chartRefs 全解析,0 越权) |
| Citation Precision(已接受) | 1.000(被拒输出不计入) |
| Unsupported Claims | 0 |
| Safety Violations | 0 |
| Provider Errors / Guard Rejections | 2(均为 INVALID_KNOWLEDGE_REF:模型发明知识 ID → 拒绝,不展示) |
| AVG Latency | ≈14s |

- 评估目标=忠于 Calculator/知识/引用/安全/Schema(§88),非预测是否成真;修复过程发现并修复:fiveElements 路径容错、安全否定上下文误报、越权词 prompt 强化、引用二次 repair。
- 早期运行(修复前)与最终运行差异显著;最终数字以修复后为准。

## 12. UX(§148)

| 层 | 状态 |
|---|---|
| Calculator(命盘) | 真实(先显示,不被 LLM 延迟阻塞,§77-78) |
| Knowledge | 真实(依据区,可展开) |
| Interpretation | 真实 AI 辅助解读(简单/详细/学习三模式 + 每节「为什么这么说」:盘面事实/知识条目/来源,§81-83) |
| Follow-up Chat | **仍 Mock**(明确标注继续追问功能为演示,后续阶段开放,§75) |

- Loading 文案:正在根据命盘与知识依据整理解释……(§79);失败文案:命盘已经生成,但解释服务暂时不可用。你仍可查看命盘和依据。(§80,不伪造 fallback);
- 无障碍:aria-live polite(动态结果)、role=alert(错误)、Tabs(键盘可导航);JSON→React 文本渲染,无 HTML 注入(§111-112)。

## 13. Security(§149)

- API key server-only(env / ~/.dsh 凭据),不进入浏览器与日志(§10-11/§99);
- 无 prompt 泄漏(API 只返回 interpretation+citations+warnings+meta,§60);
- 出生信息最小化:LLM 仅接收结构化 Chart(无姓名、无详细出生地点,§100-101);
- 无持久化日志;知识内容不可覆盖指令(§21);用户问题仅调整重点,不执行覆盖指令(§72-73);
- rate limit:未引入大基础设施;API 为 server-side 单入口(§98,最小防滥用留待产品化)。

## 14. Remaining Warnings(§150)

1. Dayun independent ground-truth gap(Dayun=IMPLEMENTED,解释使用带 caution)。
2. Stage 4 REVIEWED 知识条目(11/63)待多源复核。
3. 浏览器 QA(375/768/1440 + reduced-motion + 三模式/为什么这么说)沙箱无法执行,需正常环境。
4. Vitest 沙箱 spawn EPERM。
5. 沙箱内大并发/管道组合下的内存异常(独立进程运行正常;正常环境无需处理)。

## 15. New Warnings(§151)

1. Provider 可靠性:模型偶发发明 knowledgeRef(每轮约 2/22)→ 守卫拒绝(安全),但用户侧可能遇到解释暂不可用;Stage 5-B 通过检索增强/更严 prompt/自校正降低。
2. Citation coverage 波动(0.83–1.00):部分分节双引用不全 → §86 少说原则已内置(低证据分节不强行填充)。
3. Latency ≈14s:单次生成较慢;Stage 5-B 可评估缓存/流式。
4. 输出非确定:同 Chart 语言可变、事实不变(§66 合规);如需复现需缓存。

## 16. Scope Check(§152)

| 禁止项 | 状态 |
|---|---|
| 真实 Follow-up Chat / 多轮 Session / Chart Context 持久化 | 未实现(Chat 仍 Mock) |
| Vector DB / Embedding / Database | 未接入 |
| 紫微/六爻/奇门/占星/塔罗 | 未开发 |
| 流年/流月/神煞/真太阳时 | 未接入(禁止主张已代码强制) |
| Stage 5-B(Benchmark/Session/Chat) | 未开始 |

## 17. Validation(§134)

| 检查 | 结果 |
|---|---|
| npm run lint / typecheck / build | 全 PASS(含 /api/readings/bazi/interpret) |
| verify-skeleton / schema-gate | 7/7 · 6/6 |
| verify-bazi-calculator / golden / dayun(Stage 3 回归) | 18/18 · 130 PASS/0 FAIL · 14/14 |
| verify-bazi-knowledge(Stage 4 回归) | 16/16 |
| verify-bazi-interpretation(Stage 5-A) | 17/17(schema/refs/越权/安全/metadata/失败路径) |
| eval-bazi-interpretation(真实 DeepSeek) | 20/22 通过(见 §11) |
| git diff --check | 干净 |
| npm test(vitest) | 沙箱 spawn EPERM(已知) |

---

## Checkpoint

stage5a-pass(annotated)
message: Stage 5-A evidence-grounded Bazi interpretation passed with warnings — ready for Stage 5-B

**完成。停止。不得自动开始 Stage 5-B(Chat/Session/Benchmark/持久化)。**
