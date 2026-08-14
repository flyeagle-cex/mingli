# ADR-003:Harness 边界(Calculator / Knowledge / LLM 彻底分离)

- 状态:已接受(2026-08-14)
- 关联:PROJECT_SPEC.md §3、ARCHITECTURE.md §1

## 背景

项目最大风险是让 LLM 直接"猜盘"。V3.0 规划书 P0 原则:排盘和解释彻底分离。

## 决策

固定分层边界:

```text
Time Engine(时间标准化)
→ Calculator(确定性排盘,禁止调用 LLM)
→ Chart JSON(确定性事实)
→ Knowledge Core(证据检索,只找资料不排盘)
→ Method Skill(流程编排)
→ LLM(解释与交互,永不修改 Chart)
→ Result Composer(组装 事实/证据/解释 三层)
→ Quality Gates(一致性/引用/安全)
```

LLM 允许:意图识别、术语解释、结果总结、规则整合、自然语言问答、教学式解释。
LLM 禁止:编造盘面、修改计算结果、编造规则、伪造文献、宿命化表达。

## 理由

- 可测试:固定输入必须输出固定 Chart。
- 可证明:算法正确性与解释质量可分开验证。
- 可维护:任一方法升级不影响其他层。

## 后果

- Calculator 层必须 100% 单元测试覆盖(Golden Cases)。
- LLM 输出必须 Schema 校验 + retry + 超时处理(Stage 5)。
- 生产知识只读,Agent 不得自动修改 Production Rules。
