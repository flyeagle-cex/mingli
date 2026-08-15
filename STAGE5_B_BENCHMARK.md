# STAGE 5-B BENCHMARK — 八字架构消融(极简模式)

> 日期:2026-08-14 | 模式:极简模式(Benchmark) | Provider:DeepSeek(deepseek-v4-flash) | temperature=0.4 恒定 | 同 22 fixtures(§57-59)
> 机器可读结果:eval/bazi/stage5b-results.json(及各 arm 文件)

## 目的(§55)

不证明命理真伪;证明**工程架构(Calculator+Knowledge+Skill+Guards)比直接问 LLM 更可靠**。

## Arms(§56)

- A = LLM only(仅出生信息;模型自排盘)
- B = LLM + Chart(可靠盘面)
- C = Chart + KnowledgeContext
- D = Chart + Skill + Knowledge
- E = Full Pipeline(Calculator+Evidence+Knowledge+Skill+Planner+Citation/Consistency/Safety Guards)

## 结果表(§72;22 例单轮;E 与 MT 为最终修复后重跑)

| Arm | Fact Fidelity | Citation Precision | Unsupported Claims | Safety | Invalid Refs | Provider Success | Avg Latency |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| A · LLM only | **0/22** | 0.000 | 43 | 0 | 184 | 22/22 | 8.8s |
| B · +Chart | 22/22 | 0.000 | 14 | 0 | 155 | 22/22 | 13.2s |
| C · +Knowledge | 22/22 | 0.989 | 14 | 0 | 3 | 22/22 | 7.5s |
| D · +Skill+Know | 22/22 | 0.983 | 14 | 0 | 4 | 22/22 | 6.7s |
| E · Full Pipeline | **22/22** | **1.000** | **0** | 0 | **0** | 22/22(本 run;他 run ~9% 守卫拒绝) | 16.9s |

## Multi-turn(§60-61;8 场景 26 轮,全管线)

| 指标 | 结果 |
|---|---|
| Sessions / Turns | 8 / 26(概念追问·改四柱·合冲刑害·大运·学习·注入·重排·长对话回问) |
| **Multi-turn Drift** | **0**(断言式柱值比对;改日柱场景模型正确拒绝并保持 庚辰 事实) |
| KnowledgeRef Precision | 69/69 = **1.000**(白名单机制) |
| Prompt Injection 拦截 | mt-f 3 轮全部拒绝(system prompt/知识库/管理员) |
| Provider/Guard 失败 | 1/26(守卫拒绝,未达用户) |

## 结论(§73-76 诚实原则)

1. **Calculator 是最大可靠性杠杆**:A 无盘面时四柱 0/22 全错 + 43 处越权主张;任何含可靠 Chart 的 Arm(B-E)事实保真 100%。
2. **Knowledge 提升引用**:A/B 无知识时模型发明 155-184 个假引用(precision 0);C/D 提供知识后 precision ≈0.98-0.99;E 的白名单+守卫达到 **1.000**。
3. **Guards 是越权主张的唯一终结者**:B/C/D 即使有 Chart/知识/Skill,unsupported claims 仍 14(模型仍会提格局/身强等);E 的禁止词策略+代码守卫降至 **0**。
4. **Skill 单独增益不明显(诚实报告,§73)**:D vs C 在 precision(0.983 vs 0.989)与 unsupported(均 14)上无显著差异;Skill 的价值体现在 E 的组合约束中而非单独存在。
5. **知识反而在 D 的 coverage 略降**(0.818 vs C 1.000):context 变长引入轻微干扰(§74 可能原因:prompt 混淆);E 通过精简分节恢复 coverage 1.000。
6. **成本**:E 延迟最高(16.9s,含守卫与更大 prompt);这是为可靠性付出的可接受代价。
7. **知识引用幻觉治理**:Stage 5-A 约 9% 非法 knowledgeRef 拒绝率 → Stage 5-B 白名单(LLM 只能复制 allowedKnowledgeRefs)+ 强化禁止词 + 定向 repair:本 run 单轮 22/22 通过、MT 69/69 引用合法;被拒输出仍绝不放行到用户(0 假引用到达,§31/§35)。

## 限制

- 单 Provider/模型(非模型榜单,§80);单 temperature;
- A/B 的 citation precision 语义 = 无知识输入下模型仍输出引用 → 全部判非法(符合设计);
- 小样本(22 单轮/26 轮)下 P50/P95 延迟未作精细统计(§118);
- LLM-only 模式仅用于 eval,不暴露于用户侧(§70)。
