# METHOD_ADAPTER_SPEC — 方法适配器接口规格(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14
> 关联:ARCHITECTURE.md §4、SKILL_SPEC.md、schemas/

---

## 1. 目的

定义所有命理方法的统一接入契约。**任何新方法只要实现本接口即可接入平台**,不共享内部算法,不绑定特定技术栈。

本规格是 Stage 0 的冻结接口,后续大规模 UI 编码必须建立在本接口之上。

---

## 2. 核心接口(冻结)

```ts
// packages/method-core/src/adapter.ts

export type MethodId =
  // V1 产品 Active(ADR-007 / CR-001 APPROVED,Schema Review Gate 2026-08-14)
  | 'bazi'
  | 'ziwei'
  | 'liuyao'
  | 'qimen'
  | 'astrology'
  | 'tarot'
  // Schema 支持的历史方法(产品 coming-soon;保留,不删除)
  | 'liuren'
  | 'meihua';

export interface ValidationResult {
  ok: boolean;
  errors: FieldError[];      // 字段级错误
  warnings: string[];
}

export interface FieldError {
  field: string;
  code: string;              // 如 'required' | 'invalid_date' | 'out_of_range'
  message: string;
}

export interface NormalizedInput {
  [key: string]: unknown;    // 方法专属,见各方法 schema
}

export interface ChartResult {
  method: MethodId;
  chart: unknown;            // 方法专属盘面数据
  derived: Record<string, unknown>;  // 派生结构(如强弱、用神、体用)
  warnings: string[];
  provenance: ProvenanceEntry[];
}

export interface ProvenanceEntry {
  kind: 'algorithm' | 'rule' | 'data-source';
  id: string;
  version?: string;
  description?: string;
}

export interface EvidenceBundle {
  method: MethodId;
  entries: EvidenceEntry[];
}

export interface EvidenceEntry {
  knowledgeId: string;
  rule: string;
  source: string;
  sourceType: string;
  confidence: 'high' | 'medium' | 'low';
  relevance: number;         // 0-1 检索相关度
}

export interface MethodContext {
  method: MethodId;
  chartSummary: string;      // 供 LLM 的盘面摘要(确定性事实描述)
  evidence: EvidenceBundle;
  userQuestion?: string;
}

export interface MethodAdapter {
  methodId: MethodId;

  validateInput(input: unknown): ValidationResult;

  normalizeInput(input: unknown): NormalizedInput;

  calculateChart(input: NormalizedInput): Promise<ChartResult>;

  buildEvidence(chart: ChartResult): Promise<EvidenceBundle>;

  buildContext(
    chart: ChartResult,
    evidence: EvidenceBundle
  ): Promise<MethodContext>;
}
```

---

## 3. 引擎统一输出(冻结)

```ts
export interface EngineOutput<T = unknown> {
  method: MethodId;
  engineVersion: string;      // 如 'bazi@0.1.0'
  input: unknown;             // 用户原始输入(脱敏前)
  normalizedInput: NormalizedInput;
  chart: T;                   // 原始盘面
  derived: Record<string, unknown>;
  warnings: string[];
  provenance: ProvenanceEntry[];
}
```

`packages/method-core` 提供 `toEngineOutput(adapter, input)` 辅助函数,统一封装流程:

```text
validateInput → normalizeInput → calculateChart → EngineOutput
```

---

## 4. 各方法输入契约(草案,MVP 冻结)

### 4.1 bazi(八字)

```json
{
  "date": "2004-03-02",
  "time": "13:30",
  "timezone": "Asia/Shanghai",
  "location": "北京",
  "calendar": "solar",
  "gender": "female",
  "useTrueSolarTime": false,
  "question": "可选"
}
```

### 4.2 liuren(大六壬)

```json
{
  "datetime": "2026-08-14T16:00:00",
  "timezone": "Asia/Shanghai",
  "question": "这次考试能否通过?"
}
```

### 4.3 meihua(梅花易数)

```json
{
  "question": "当前选择如何?",
  "method": "time" | "numbers",
  "datetime": "可选(时间起卦用)",
  "numbers": [3, 8, 15],
  "upper": 8,
  "lower": 8,
  "moving": 6
}
```

### 4.4 astrology(西洋占星 Natal)

```json
{
  "date": "2004-03-02",
  "time": "13:30",
  "timezone": "Asia/Shanghai",
  "location": "北京",
  "coordinates": { "latitude": 39.9, "longitude": 116.4 },
  "houseSystem": "placidus",
  "question": "可选"
}
```

### 4.5 tarot(塔罗)

```json
{
  "spread": "three-card",
  "question": "当前感情状况?",
  "drawMode": "interactive" | "auto",
  "seed": "可复现随机种子(可选)"
}
```

---

## 5. Method Router(冻结)

路由不依赖模型猜测,页面选择即绑定方法:

```http
POST /api/readings/bazi
POST /api/readings/liuren
POST /api/readings/meihua
POST /api/readings/astrology
POST /api/readings/tarot
POST /api/readings/{chartId}/chat
```

`packages/method-core` 提供 `getAdapter(methodId): MethodAdapter` 注册表,方法包自注册。

---

## 6. Calculator Tool(冻结)

Tool 与 Skill 分离:

```text
liuren_calculate: Input → Chart       # Tool,只做确定性计算
Liuren Skill: 决定何时调用/如何检查/如何看结果/查哪些资料/如何组织解释
```

Tool 契约(供 Harness 调用):

```ts
interface CalculatorTool {
  name: string;              // 如 'liuren_calculate'
  description: string;
  inputSchema: unknown;      // JSON Schema
  execute(input: unknown): Promise<EngineOutput>;
}
```

---

## 7. 错误处理

| 错误 | 场景 | HTTP |
|---|---|---|
| `ValidationError` | 输入校验失败 | 400 |
| `CalculationError` | 排盘算法内部错误 | 500 |
| `UnsupportedMethodError` | 未注册方法 | 404 |
| `EvidenceRetrievalError` | 证据检索失败(可降级) | 200 + warnings |

所有错误统一 JSON 结构:`{ code, message, details?, requestId }`。

---

## 8. 接口冻结验收

- [ ] `packages/method-core` 类型通过 `tsc --noEmit`。
- [ ] Mock Adapter(测试用)通过全部接口方法。
- [ ] Method Router 对 5 个 MVP 方法均有映射。
- [ ] `schemas/` 中的 JSON Schema 与 TS 类型一致。
- [ ] Golden Cases 用例可被 Calculator 执行并比对。

---

## 9. 变更流程

接口变更必须:
1. 新增 ADR;
2. 同步更新本文件、`schemas/`、`SKILL_SPEC.md`;
3. 更新所有已实现 Adapter 与测试。