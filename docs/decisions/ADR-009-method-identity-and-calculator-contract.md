# ADR-009:Method Identity 三层概念与 Stage 3 Bazi Calculator 契约

- 状态:已接受(2026-08-14,Schema Review Gate)
- 关联:ADR-007、CR-001、METHOD_ADAPTER_SPEC.md、packages/schemas、apps/web/src/config/methods.ts
- 注意:ADR-008 已预留(大六壬流派口径冻结),本 ADR 使用 ADR-009。

---

## 背景

Stage 1-B 产品落地后,"方法"一词在项目内同时指代三类不同概念,存在混淆:

1. Schema 能表达的方法(Schema `MethodId`);
2. V1 产品开放的方法(Product Active / Coming Soon);
3. 已实现真实 Calculator 的方法。

Stage 0 冻结的 `MethodId` 只有 5 个成员,无法表达 V1 Active 中的 ziwei/liuyao/qimen(CR-001)。产品配置临时以 `schemaSupported: false` 标注差异,该方案在 UI 阶段可接受,但作为 Stage 3 引擎接入前的最终状态不可接受。

## 决策

### 1. Method Identity 三层概念(正式区分)

| 层 | 定义 | 控制方 | 当前状态 |
|---|---|---|---|
| **Schema Method** | 核心系统能合法表达的方法 ID | `packages/schemas` 的 `MethodId` + `SCHEMA_METHOD_IDS` | 8 个:bazi/ziwei/liuyao/qimen/astrology/tarot/liuren/meihua(CR-001 APPROVED) |
| **Product Method** | 前端产品展示/开放的方法 | `apps/web/src/config/methods.ts`(ADR-007 单一真源) | 6 Active + 7 Coming Soon |
| **Calculator Capability** | 已拥有真实 Calculator 的方法 | 各方法包 + `METHOD_REGISTRY.md` engine 字段(未来可加 calculatorStatus) | Stage 3 首个 = bazi |

- **Product active ≠ Calculator implemented**:ziwei/liuyao/qimen 是 V1 Active 但无 Calculator;liuren/meihua 有 Schema 表达力但是 Coming Soon。
- `schemaSupported` 只表示"核心 Schema(MethodId)能合法表达该方法",不表示 Calculator 已实现(CR-001 后全部 V1 Active 为 true)。
- 核心 Schema 不承载 UI 状态(coming-soon/active/cardColor/theme/tagline 等),UI 状态一律留在 Product Config。

### 2. Stage 3 Bazi Calculator 契约(冻结)

#### 2.1 输入契约(Stage 3 Input Contract)

| 字段 | 类型 | 语义 |
|---|---|---|
| `birthDate` | string(YYYY-MM-DD) | 必填 |
| `birthTime` | string(HH:mm) | 必填 |
| `birthPlace` | string | Stage 3A 暂为 **metadata**(记录/展示);不引入经纬度/地理编码 |
| `gender?` | 'male' \| 'female' \| 'other' | 可选(十神无性别差异时可不参与) |
| `timezone` | string(IANA) | 参与时间解释,如 Asia/Shanghai;Schema 暂允许任意 string,Calculator 契约约定为 IANA |
| `useTrueSolarTime` | boolean | **V1 默认 false**(钟表时间);true 暂未实现时 Calculator 必须返回 warning/unsupported;禁止 UI 显示已启用而引擎静默忽略 |

#### 2.2 输出契约(Stage 3 Output Contract)

- Calculator 唯一标准输出 = `FortuneChart<BaziChartData>`(BaziChartData 冻结于 packages/schemas/src/bazi.ts)。
- 禁止 Calculator 返回 HTML / React 组件 / 自然语言分析 / AI Reading。
- `Reading<T>` 是后续(Stage 4/5)由 Chart + Knowledge + LLM 组装的结果包装,Calculator 不直接生成。

#### 2.3 BaziChartData 范围(Stage 3A)

- 必含:`fourPillars`(年/月/日/时,天干地支严格枚举)。
- 可选:`fiveElements.distribution`(数量,不做强弱/喜用判定)、`tenGods`(确定性映射;含义属 Knowledge/Interpretation 层)。
- **大运(dayun)进入 Stage 3B**:需 Golden Cases 验证后才可进入;不得因候选库有 API 就默认可信。

#### 2.4 Calculator Adapter

- 复用冻结的 `MethodAdapter` 接口(method-core,含 `toEngineOutput`),不建立第二套 Calculator 接口。
- Calculator Tool 契约(method-core/src/calculator-tool.ts)与 METHOD_ADAPTER_SPEC §6 对齐:`name/description/inputSchema/execute`。
- 依赖方向:`apps/web → method-core → 外部计算库 → schemas`;Calculator 不得 import React/Next.js/apps/web。

### 3. 其它

- **不新增 Calculator Registry**:Stage 3 只有一个真实 Calculator(bazi),保持 YAGNI;方法包自注册沿用现有 Method Router。
- **Schema 版本化**:当前内部开发期,不建立大型版本化系统;公开 API/持久化开始后再引入。`packages/schemas` 包版本随本 Gate 升为 0.2.0 作为变更标记。
- **Golden Cases**:bazi 现有 0 例已核验(Schema Review Gate 记录为 GAP)。Stage 3 允许开始实现,但最终"Calculator verified"结论必须基于 ≥50 例与权威万年历对拍;Gate 结论为 PASS_WITH_WARNINGS(见 SCHEMA_REVIEW_GATE_REPORT.md)。

## 理由

- 三层概念分离消除"Product active = Calculator implemented"的等价误解,避免产品状态错误影响引擎排期。
- 纯增量扩展 MethodId(无删除)满足"Schema supported ≠ V1 product active"原则。
- 真太阳时默认 false、true 未实现必须显式 warning,保证 UI 输入与 Calculator 行为一致(禁止静默忽略)。
- 输出契约限定 FortuneChart<BaziChartData>,守住"排盘与解释彻底分离"P0 原则。

## 后果

- CR-001 关闭(APPROVED);`schemaSupported` 语义澄清;全部 V1 Active 可由核心 Schema 表达。
- Stage 3 按冻结契约实现 bazi Adapter/Calculator/Golden Cases;liuren 相关 ADR-008 编号不受影响。
- 新增 Schema 方法(如 coming-soon 方法进入 Active)必须走新 CR + 本 ADR 变更流程。
