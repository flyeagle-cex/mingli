# TEST_STRATEGY — 测试策略(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14
> 关联:PROJECT_SPEC.md §9、ARCHITECTURE.md

---

## 1. 五类测试(冻结)

| 类别 | 工具 | 优先级 | 说明 |
|---|---|---|---|
| Calculator Unit Test | Vitest | P0 | 固定输入必须输出固定 Chart,最高优先级 |
| Golden Cases | Vitest(数据驱动) | P0 | 每种方法 50~200 个标准案例,保存 input/expected chart/source |
| Integration Test | Vitest(跨模块) | P0 | 验证 Time Engine / Method Adapter / Calculator / Schema / Tool 之间的跨模块集成:输入 → 标准化 → 排盘 → 证据检索的完整链路 |
| Skill Evaluation | Vitest / 评估脚本 | P1 | 工具调用正确、规则引用正确、不改盘面事实、无幻觉 |
| E2E | Playwright | P1 | 首页→东方→方法→输入→生成→对话 |

---

## 2. Golden Cases 格式(冻结)

```json
{
  "id": "liuren-golden-001",
  "method": "liuren",
  "input": {
    "datetime": "2026-08-14T16:00:00",
    "timezone": "Asia/Shanghai",
    "question": "测试用例"
  },
  "expected": {
    "dayGanzhi": "丙申",
    "fourKe": ["...", "...", "...", "..."],
    "sanChuan": ["...", "...", "..."],
    "branches": {}
  },
  "source": "手排对照表 / 《大六壬指南》示例 / 权威工具 A 对拍",
  "note": ""
}
```

存放位置:`tests/golden/<method>/golden-001.json`(或按方法包内 `golden/`)。

---

## 3. CI 检查清单(每次 PR)

```text
lint
typecheck
unit
golden
integration
e2e-smoke
schema
```

全部通过才可合并。

---

## 4. Benchmark(极简模式)

```text
eval/
指标:
Chart Accuracy
Tool Call Success
Evidence Precision
Citation Coverage
Hallucination Rate
Schema Validity
Latency
Token Cost
```

四组对比:

```text
Baseline LLM
VS
LLM + Skill
VS
LLM + Skill + RAG
VS
LLM + Skill + Calculator
```

量化 Skill 是否真正提高可靠性。

---

## 5. 本 Stage 验收

- [x] 测试框架选型(Vitest + Playwright)写入 PROJECT_SPEC。
- [x] Golden Cases 目录结构与格式冻结。
- [x] Mock Adapter 的 Calculator Unit Test 骨架可通过(`packages/method-core`)。

---

## 6. 测试数据来源纪律

Golden Cases 的 expected 值必须来自:

1. 权威排盘工具对拍(如 iztro 对紫微、万年历对干支);
2. 经典古籍示例(标注出处);
3. 手排对照(人工核验,记录核验人)。

禁止用"LLM 生成的值"作为 expected 基准。
