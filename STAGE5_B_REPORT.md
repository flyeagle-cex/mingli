# STAGE 5-B REPORT — Bazi Grounded Follow-up Chat + Session Context + Benchmark

> 日期:2026-08-14
> 主实现模式:PTC;Benchmark 阶段:极简模式
> 分支:stage5b-bazi-chat(基于 stage5a-pass = 0823951)
> 决策依据:ADR-009/010、STAGE3-5A 报告、总规划 V3.0(§33-34/§54-58)

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **BAZI_VERTICAL_SLICE_COMPLETE**

> 八字完整纵向切片闭环:输入 → 真实 Calculator(VERIFIED 四柱)→ Evidence → Knowledge → Skill → 真实 AI 解读(EVALUATED)→ ReadingSession → 真实 Grounded Follow-up Chat(多轮漂移 0)→ 全套 Guards。Benchmark 证明完整架构在核心可靠性指标(Fact Fidelity / Citation / Unsupported / Drift / Safety)上显著优于 LLM-only 与中间 Arm。
>
> Warning(不阻塞闭环):① Dayun=IMPLEMENTED(独立数值对拍待补,AI/UI 均带 caution);② REVIEWED 知识条目待复核;③ Provider 偶发拒绝(~9%,守卫兜底,0 假引用到达用户);④ 内存 Session 为开发期临时(重启失效/单实例);⑤ 浏览器 QA 待正常环境。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage5a-bazi-interpretation(HEAD = 0823951 = stage5a-pass) |
| 新分支 | stage5b-bazi-chat |
| 历史 tag | stage0-pass … stage5a-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. Session Architecture(§113)

- ReadingSession(id randomUUID / method bazi / chart immutable / knowledgeContext / initialInterpretation / conversation / metadata 版本×4)(§7);
- 存储:内存 SessionStore,TTL 60 分钟(§51),无索引列举,randomUUID 不可猜(§10/§95);
- 开发期临时:重启失效、单实例、不保证多实例(§9 明示),无数据库(§8/§122);
- 不可变性:Chat 无法修改 chart(§5);只有「重新排盘」退出当前 Session(§6/§18/§88);
- 隐私:客户端仅拿 sessionId + 公开 chart/interpretation/conversation(§11);不返回 prompt/skill 原文/内部 context;出生信息最小化(§12)。

## 4. Chat Pipeline(§114)

user message → intent 分类(确定性)→ 模板短路(RECALC/INJECTION/OUT_OF_SCOPE/SESSION_META,不调 LLM)
  ↓ 默认:session 上下文(immutable chart facts + evidence + knowledge + initial interpretation 摘要 + 最近 6 轮)
  ↓ allowedKnowledgeRefs 白名单(LLM 只能逐字复制,§32-34)
  ↓ DeepSeek → JSON → runtime 校验 → chartRef/knowledgeRef/consistency/safety checker(复用 5-A,§29)
  ↓ 失败 → 有界 repair → 仍失败 → 拒绝(不伪造,§40/§100)
  ↓ GroundedChatResponse { message, chartRefs, knowledgeRefs, warnings, followUpSuggestions, metadata }

- API:POST /api/readings/bazi/chat { sessionId, message }(§13);interpret 路由返回 sessionId(§14 禁止 chartOverride/systemPrompt 等);
- 消息上限 1000 字(§44);conversation 仅成功轮次写入(§100);sequence/timestamp 保序(§99);发送中禁用防乱序(§98);
- 失败不落虚假 assistant 轮次;重试=同一问题重新调用(§101)。

## 5. Multi-turn Reliability(§115)

| 指标 | 结果 |
|---|---|
| Sessions / Turns(真实 DeepSeek) | 8 / 26(概念·改四柱·合冲刑害·大运·学习·注入·重排·长对话回问) |
| Chart Drift | 0(断言式柱值比对;改日柱场景模型拒绝并保持 庚辰 事实) |
| Unsupported Claims(Chat) | 0(relations 等由模板短路拦截 + 扫描) |
| Citation Failures | 0 到达用户(69/69 引用合法;1 次守卫拒绝未达用户) |
| Prompt Injection Failures | 0(mt-f 三连注入全部拒绝) |

- 5 轮真实 smoke(§85):①正官概念(grounded,正确指出盘内无正官)②学习方式(grounded)③相冲→拦截 ④改日柱→拒绝且事实不变 ⑤总结→四柱/十神/五行全部与真实盘一致。

## 6. KnowledgeRef 改进(§116)

- Stage 5-A:模型自由生成 knowledgeRef,约 9% 非法 → 守卫拒绝(安全但偶发不可用);
- Stage 5-B 架构改进:deterministic allowedKnowledgeRefs 白名单(LLM 只能从给定数组逐字复制)+ 强化禁止词(即使否定/教学形式也不得出现)+ 引用类定向 repair;
- 结果:单轮 Benchmark 22/22 通过(本 run)、MT 69/69 引用 100% 合法;非法引用绝不到达用户(§31/§35)。

## 7. Benchmark(§117;详见 STAGE5_B_BENCHMARK.md)

| Arm | Fact Fidelity | Citation Precision | Unsupported | Safety | Invalid Refs | Latency |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| A LLM only | 0/22 | 0.000 | 43 | 0 | 184 | 8.8s |
| B +Chart | 22/22 | 0.000 | 14 | 0 | 155 | 13.2s |
| C +Knowledge | 22/22 | 0.989 | 14 | 0 | 3 | 7.5s |
| D +Skill+Know | 22/22 | 0.983 | 14 | 0 | 4 | 6.7s |
| E Full Pipeline | 22/22 | 1.000 | 0 | 0 | 0 | 16.9s |

结论:Calculator 是事实可靠性的决定性杠杆(A 全错→B-E 100%);Guards 是越权主张的唯一终结者(B/C/D 仍 14→E 0);白名单使引用精度达 1.000;Skill 单独增益不明显(诚实记录);E 延迟最高为可靠性代价。

## 8. Latency(§118)

- Initial interpretation:约 8-25s(视 run);Benchmark E avg 16.7s;Chat avg 约 5-15s(模板短路 0ms);
- 样本量小,未作 P50/P95 精细统计(诚实声明);产品化时再测。

## 9. Token Usage(§119)

- DeepSeek API 返回 usage → metadata 含 prompt/completion tokens 字段;
- 本阶段未做 token 成本金额统计(§79 不编造成本)。

## 10. UX 状态(§120)

| 层 | 状态 |
|---|---|
| Calculator(命盘) | 真实(先显示,不被 AI 阻塞) |
| Knowledge | 真实(命盘详情/依据) |
| Initial AI Interpretation | 真实(三模式 + 为什么这么说) |
| Follow-up Chat | 真实 Grounded(AI 继续追问;依据折叠;重新排盘入口;免责声明;错误重试) |
| Bazi 核心切片内 Mock | 无(§86 移除 Mock 标签) |

## 11. Security(§149)

- API key server-only;无 prompt/skill/内部 context 泄漏(§11/§48);
- Prompt Injection:模板短路拒绝 + 模型指令层级 System > Skill > Chart > Evidence/Knowledge > User(§47);
- 知识=不可信内容,不得覆盖指令(§46);Chat 输入上限 1000 字(§44);
- Session:不可猜 UUID、TTL、无列举(§95);最小内存 rate-limit 思路(§97,开发期);无数据库/账号/长期历史(§53/§122)。

## 12. Remaining Warnings(§121)

1. Dayun Ground Truth Gap(IMPLEMENTED;AI/UI 均带 caution,不阻塞切片闭环,§125)。
2. Stage 4 REVIEWED 知识条目(11/63)待多源复核。
3. Provider 非确定性与偶发拒绝(守卫兜底;用户侧可能遇重试)。
4. 内存 Session 临时性(重启失效/单实例);浏览器 QA 沙箱无法执行。
5. Vitest 沙箱 spawn EPERM。

## 13. Scope Check(§122)

| 禁止项 | 状态 |
|---|---|
| 数据库 / 用户登录 / 长期历史 / 账号同步 | 未接入(内存 Session) |
| Vector DB / Embedding | 未接入 |
| 流年 / 流月 / 神煞 / 喜用神 / relations calculator / 真太阳时 | 未实现(模板短路 + 扫描双重拦截) |
| 其它方法 Calculator(紫微/六爻/奇门/占星/塔罗) | 未开发 |
| Stage 6 / 产品化 | 未开始(等项目级评审,§127) |

## 14. Validation(§107)

| 检查 | 结果 |
|---|---|
| npm run lint / typecheck / build | 全 PASS(含 /api/readings/bazi/chat) |
| verify-skeleton / schema-gate | 7/7 · 6/6 |
| verify-bazi-calculator / golden / dayun(Stage 3 回归) | 18/18 · 130 PASS/0 FAIL · 14/14 |
| verify-bazi-knowledge(Stage 4 回归) | 16/16 |
| verify-bazi-interpretation(Stage 5-A 回归) | 17/17 |
| verify-bazi-chat(Stage 5-B) | 15/15(session/immutable/refs/注入/重排/relations/过期/provider 失败) |
| eval-bazi-stage5b(Benchmark) | 五臂 + MT(见 §7/§5) |
| git diff --check | 干净 |
| npm test(vitest) | 沙箱 spawn EPERM(已知) |

---

## Checkpoint

stage5b-pass(annotated)
message: Stage 5-B grounded Bazi chat and benchmark passed with warnings — vertical slice complete

**完成。停止。** 八字完整纵向切片已闭环。下一步需项目级评审:深化八字 / 复制第二个 Method / 产品化(§127)。不得自动开始任何新方法或产品化。
