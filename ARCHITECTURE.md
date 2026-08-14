# ARCHITECTURE — 系统架构说明(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14
> 关联:PROJECT_SPEC.md、METHOD_ADAPTER_SPEC.md、TIME_ENGINE_SPEC.md、SKILL_SPEC.md、KNOWLEDGE_SPEC.md

---

## 1. 架构总览

```text
┌───────────────────────────────────────────────┐
│                   USER                        │
└─────────────────────┬─────────────────────────┘
                      │
┌─────────────────────▼─────────────────────────┐
│                NEXT.JS FRONTEND               │
│ Home / Method / Form / Chart / Chat / Learn  │
└─────────────────────┬─────────────────────────┘
                      │
┌─────────────────────▼─────────────────────────┐
│                  API GATEWAY                  │
│ Validation / Rate Limit / Session            │
└───────────┬─────────────────┬─────────────────┘
            │                 │
     ┌──────▼──────┐   ┌──────▼──────────┐
     │ METHOD CORE │   │ HARNESS RUNTIME │
     │ Calculator  │   │ Router / Skills │
     │ Time Engine │   │ Tools / Agent   │
     └──────┬──────┘   └──────┬──────────┘
            │                 │
            │          ┌──────▼──────────┐
            │          │ KNOWLEDGE CORE │
            │          │ Rules / RAG    │
            │          │ Citations      │
            │          └──────┬─────────┘
            │                 │
            └──────────┬──────┘
                       │
               ┌───────▼────────┐
               │ RESULT COMPOSER │
               │ Fact            │
               │ Evidence        │
               │ Interpretation  │
               └───────┬────────┘
                       │
               ┌───────▼────────┐
               │ Quality Gates   │
               │ Consistency     │
               │ Citation        │
               │ Safety          │
               └────────────────┘
```

### 层职责(不可混淆)

| 层 | 职责 | 禁止 |
|---|---|---|
| Time Engine | 时间标准化、历法/天文/干支转换 | 业务逻辑 |
| Calculator | 方法专属确定性排盘 → Chart JSON | 解释、调用 LLM |
| Knowledge Core | 规则检索、证据组装、引用 | 排盘、生成解释 |
| Harness Runtime | Method Router、Skill 加载、Tool 调度 | 排盘事实篡改 |
| LLM Interpretation | 基于 Chart + Evidence 生成解释 | 计算、编造规则/文献 |
| Result Composer | 组装 事实/证据/解释 三层输出 | 生成新事实 |
| Frontend | 视觉呈现、交互、追问 | 排盘计算(除本地展示用) |

---

## 2. 核心数据流(MVP)

```text
① 用户选择方法
② 前端加载 Method Schema
③ 用户填写输入
④ API 校验 (Zod / JSON Schema)
⑤ Time Engine 标准化
⑥ Calculator 生成 Chart JSON
⑦ Harness 加载对应 Skill
⑧ Evidence Retriever 获取规则
⑨ LLM 读取: Chart + Evidence + Question
⑩ Interpretation Planner
⑪ Citation / Consistency Check
⑫ Result Composer
⑬ 前端展示
⑭ 用户追问继续使用同一 chartId(不重新排盘)
```

---

## 3. 模块划分(Monorepo)

### 3.1 `apps/web`

Next.js(App Router)+ Tailwind + 自建组件层 + Framer Motion。页面:

```text
/                首页(东方 / 西方)
/east            东方方法大厅
/west            西方方法大厅
/method/[id]     方法详情页(统一模板)
/reading/[id]    统一结果页
/history         历史记录(Stage 7)
/about           平台说明与使用声明
```

### 3.2 `apps/api`(预留)

复杂计算或独立部署时的 API 服务。MVP 阶段业务全部走 Next.js Route Handlers。

### 3.3 `packages/schemas`

统一 Schema 的唯一真源:

```text
packages/schemas/
├── src/
│   ├── fortune-chart.ts     # 统一 FortuneChart<T>
│   ├── reading.ts           # Reading / Interpretation
│   ├── message.ts           # 对话消息
│   ├── method.ts            # Method 元数据(Method Registry 类型)
│   ├── knowledge.ts         # KnowledgeEntry
│   └── index.ts
├── json/                    # 同构 JSON Schema(供跨语言/校验)
└── package.json
```

### 3.4 `packages/time-engine`

统一时间服务,是所有时间依赖方法的公共底座(见 `TIME_ENGINE_SPEC.md`)。

### 3.5 `packages/method-core`

Method Adapter 接口、Method Router、工具注册(Calculator Tool / Evidence Tool)、错误类型(见 `METHOD_ADAPTER_SPEC.md`)。

### 3.6 `packages/knowledge-core`

知识条目加载、过滤、检索(关键词/embedding)、证据组装、引用格式(见 `KNOWLEDGE_SPEC.md`)。

### 3.7 `packages/ui`

水墨视觉设计系统:颜色、字体、Ink 组件、Chart 容器、表单组件、结果页组件。

### 3.8 `packages/harness-client`(预留)

封装 Harness 的 Skill/Tool 接入的客户端层,避免业务代码绑定临时目录约定。

### 3.9 `methods/*`

每个方法一个包,实现 Method Adapter:

```text
methods/bazi/
├── src/
│   ├── index.ts          # MethodAdapter 实现
│   ├── calculator.ts     # 排盘(基于 lunar-javascript)
│   ├── input.ts          # 输入规范化/校验
│   ├── features.ts       # Feature Extractor(供证据检索/解释)
│   └── index.test.ts
├── golden/               # 本方法 Golden Cases
└── package.json
```

### 3.10 `skills/*`

Skill 抽象组织(shared / eastern / western)。实际 DSH 注册见 `SKILL_SPEC.md` §4。

### 3.11 `knowledge/*`

知识库五级流水线(见 `KNOWLEDGE_SPEC.md`)。

### 3.12 `research/*`

`repository_registry.csv`(候选库评分)、`source_registry.csv`(资料来源)、`decisions/`(选型决策记录)。

### 3.13 `tests/*`

`golden/`(Golden Cases 数据)、`integration/`、`e2e/`(Playwright)。

---

## 4. Method Adapter 契约(冻结)

所有方法实现同一接口(详见 `METHOD_ADAPTER_SPEC.md`):

```ts
interface MethodAdapter {
  methodId: string;
  validateInput(input: unknown): ValidationResult;
  normalizeInput(input: unknown): NormalizedInput;
  calculateChart(input: NormalizedInput): Promise<ChartResult>;
  buildEvidence(chart: ChartResult): Promise<EvidenceBundle>;
  buildContext(chart: ChartResult, evidence: EvidenceBundle): Promise<MethodContext>;
}
```

### 统一引擎输出

```ts
interface EngineOutput<T = unknown> {
  method: string;
  engineVersion: string;
  input: unknown;            // 用户原始输入
  normalizedInput: unknown;  // 标准化输入
  chart: T;                  // 原始盘面
  derived: unknown;          // 计算得到的进一步结构
  warnings: string[];
  provenance: ProvenanceEntry[];  // 算法与规则版本
}
```

---

## 5. 统一结果页结构

结果页必须能区分三层(A 计算事实 / B 规则证据 / C AI 解释):

```text
01 核心摘要
02 盘面(可视化)
03 关键结构
04 逐项解释
05 用户问题回答
06 可以继续追问什么
07 规则 / 来源(→ "为什么这么说?"展开)
08 方法说明与局限
```

### 可信度状态(后台保存,前端可选展示)

```json
{
  "calculationConfidence": 1.0,
  "evidenceCoverage": 0.82,
  "interpretationConfidence": 0.68
}
```

---

## 6. 对话系统与 Session Context

```ts
interface SessionContext {
  sessionId: string;
  method: string;
  chartId: string;
  chart: unknown;
  evidence: EvidenceBundle;
  conversation: Message[];
}
```

- Chart Context 固定保存,追问不得重新排盘。
- 追问请求:`POST /api/readings/{chartId}/chat`。
- 上下文隔离:每次只加载与当前方法相关的 Skill/知识,禁止八字+六壬+紫微规则同时注入。

---

## 7. 配置与环境

```text
apps/web/.env.example
├── DATABASE_URL
├── AI_PROVIDER            # openai | deepseek | other
├── AI_MODEL
├── AI_API_KEY            # 仅服务端
├── NEXT_PUBLIC_APP_URL
└── ...
```

---

## 8. 可观测性与版本化

每次 Reading 保存:

```text
requestId, method, engineVersion, skillVersion, knowledgeVersion,
model, toolCalls, latency, errors
```

版本化:Engine / Skill / Knowledge / Prompt / Schema 各自独立版本。

---

## 9. 架构决策索引

| ADR | 主题 | 状态 |
|---|---|---|
| ADR-001 | MVP 范围冻结 | 已定 |
| ADR-002 | Method Adapter 接口 | 已定 |
| ADR-003 | Harness 边界(Calculator/Knowledge/LLM 分离) | 已定 |
| ADR-004 | 知识架构(Raw→Rules 五级 + Provenance) | 已定 |
| ADR-005 | 第一个垂直切片方法选择 | 已定 |

见 `docs/decisions/`。
