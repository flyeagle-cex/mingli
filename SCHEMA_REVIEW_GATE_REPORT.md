# SCHEMA REVIEW GATE REPORT — Stage 3 前架构与 Schema 准入审查

> 日期:2026-08-14
> Harness 模式:PTC 模式(审查/决策/冻结/类型验证)
> 分支:`schema-review-gate`(基于 `stage2-pass` = aa52fa8)
> 决策依据:ADR-007(权威路线;Stage 3 首个真实 Calculator = bazi)、CR-001、ADR-009

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE3**

> 硬条件全部满足(§65):CR-001 已关闭;6 个 V1 Active 全部可由核心 `MethodId` 表达;liuren 仍为 Schema 可表达 + Product coming-soon;Stage 3 Input/Output/BaziChartData/Calculator 契约全部明确;Mock → Real 无需重写 UI;Stage 0/1/2 无回归;无真实 Calculator Scope Creep。
>
> Warnings(不阻塞 Gate,但影响 Stage 3 最终验收):① bazi Golden Cases 已核验 0 例(GAP,Stage 3 必须与万年历对拍 ≥50 例后才能宣称 Calculator verified);② Vitest 沙箱不可用(类型断言以 tsc 承担);③ next build 沙箱 compile 模式;④ 浏览器视觉验收后补。

---

## 2. Baseline

| 项 | 值 |
|---|---|
| 分支 | `stage1-ui-prototype`(Gate 起于该分支 HEAD) |
| HEAD | `aa52fa8` = tag `stage2-pass` |
| main | `7f817c3`(Stage 0,未触碰) |
| 历史 tag | `stage0-pass` / `stage1a-pass` / `stage1b-pass` / `stage1c-pass` / `stage2-pass` 全部存在 |
| 工作树 | 干净(开始修改前 `git status --short` 无输出) |
| 文档口径 | `STAGE2_REPORT.md` 的 READY_FOR_STAGE3 → **READY_FOR_SCHEMA_REVIEW_GATE**(仅修正口径,未重写 Stage 2 历史内容);`PROJECT_STATE.md` 同步 |

---

## 3. Schema Inventory

### 3.1 核心 Schema(packages/schemas/src)

| Schema | 文件 | 当前用途 | Stage 3 是否涉及 | Gate 动作 |
|---|---|---|---|---|
| `MethodId` | fortune-chart.ts | 方法标识(引擎层能力) | **是** | 扩展至 8 成员(CR-001)+ 新增 `SCHEMA_METHOD_IDS` 运行时全集 |
| `SCHEMA_METHOD_IDS` | fortune-chart.ts | 方法全集(运行时校验) | 是 | **新增** |
| `FortuneChart<T>` | fortune-chart.ts | 排盘标准外层(Calculator 唯一输出容器) | **是** | 审查后**不修改**(已满足承载真实 Calculator) |
| `FortuneChartInput` | fortune-chart.ts | 输入载体 | **是** | **最小扩展**:新增 `useTrueSolarTime?`(默认 false 契约) |
| `FortuneChartEvidence` | fortune-chart.ts | 规则依据(证据层) | 是 | 审查后**不修改**(rule/source/confidence 已可表达;Calculator Evidence 与 Knowledge 分离见 §12) |
| `BaziChartData` | bazi.ts | 八字盘面正式数据(替代 BaziMockChartData 形态) | **是** | **新增冻结**(Stage 3 输出契约) |
| `MethodId` 派生类型(`MethodDefinition` 等) | method.ts | 方法元数据 | 间接 | 不修改(UI 状态不入核心 Schema,见 §4) |
| `Reading<T>` | reading.ts | 解读包装(Chart+Evidence+AI 组装) | 后续(Stage 4/5) | **不修改**;确认 Calculator 不直接生成 Reading |
| `Interpretation` | reading.ts | AI 解读输出 | Stage 5 | **不修改** |
| `ReadingConfidence` | reading.ts | 可信度状态 | 是(语义澄清) | **不修改**;文档澄清 calculationConfidence 语义(§20/§21) |
| `ChatMessage` / `ChatRequest` / `ChatResponse` | message.ts | 对话 | Stage 5 | **不修改** |
| `KnowledgeEntry` | knowledge.ts | 知识条目(Knowledge 层) | Stage 4 | **不修改**;与 Calculator Evidence 分层(§12) |

### 3.2 相关接口(method-core)

| 接口 | 文件 | 用途 | Gate 动作 |
|---|---|---|---|
| `MethodAdapter` | adapter.ts | 方法统一接入契约(冻结) | 复用,不建立第二套 |
| `EngineOutput<T>` / `toEngineOutput` | adapter.ts | 引擎统一输出/流程封装 | 复用 |
| `CalculatorTool` | calculator-tool.ts | Calculator Tool 契约(与 METHOD_ADAPTER_SPEC §6 对齐) | **新增**(纯接口+工厂,无真实算法) |

**结论**:真正需要 Stage 3 改动的 Schema 仅 `MethodId`(+运行时全集)与 `FortuneChartInput.useTrueSolarTime`,以及新增 `BaziChartData`;`FortuneChart<T>`/`Reading<T>`/`Interpretation`/`Chat*` 一律不动,避免超前重构。

---

## 4. Method Identity(三层概念)

正式区分三层(ADR-009):

| 层 | 定义 | 控制方 | 当前状态 |
|---|---|---|---|
| **Schema Method** | 核心系统能合法表达的方法 ID | `packages/schemas` `MethodId` + `SCHEMA_METHOD_IDS` | **8 个** |
| **Product Method** | 前端产品展示/开放的方法 | `apps/web/src/config/methods.ts`(ADR-007 单一真源) | 6 Active + 7 Coming Soon |
| **Calculator Capability** | 已拥有真实 Calculator 的方法 | 方法包 + METHOD_REGISTRY engine 字段 | Stage 3 首个 = bazi |

**Product active ≠ Calculator implemented**:ziwei/liuyao/qimen 是 V1 Active 但无 Calculator;liuren/meihua 有 Schema 表达力但是 Coming Soon。核心 Schema 不承载 UI 状态(coming-soon/active/cardColor/theme/tagline 均留在 Product Config)。

## 5. CR-001

- **Before**:OPEN;`MethodId` 仅 5 成员,ziwei/liuyao/qimen 无法表达;Product Config 以 `schemaSupported: false` 临时标注。
- **Decision**:**APPROVED**(2026-08-14,Schema Review Gate)。
- **Changes**:`MethodId` 扩展至 8 成员(纯增量);`SCHEMA_METHOD_IDS` 运行时全集;`useTrueSolarTime?` 入 FortuneChartInput;schemas@0.2.0;`schemaSupported` 语义澄清并全部 Active → true;METHOD_REGISTRY / METHOD_ADAPTER_SPEC 同步。
- **Status**:**APPROVED**(详见 docs/change-requests/CR-001-methodid-extension.md Resolution)。

## 6. CR-002

项目中**不存在** CR-002 文件(已核对 docs/change-requests/)。V1 产品范围由 ADR-007 + methods.ts 承载,与 CR-002 无冲突;如未来建立 CR-002 文档,应保持与 ADR-007/methods.ts 一致(bazi/ziwei/liuyao/qimen/astrology/tarot Active,liuren coming-soon)。

## 7. MethodId Final State

```ts
export type MethodId =
  // V1 产品 Active(与 methods.ts 一致,ADR-007)
  | 'bazi' | 'ziwei' | 'liuyao' | 'qimen' | 'astrology' | 'tarot'
  // Schema 支持的历史方法(产品 coming-soon;不删除)
  | 'liuren' | 'meihua';

export const SCHEMA_METHOD_IDS = [
  'bazi', 'ziwei', 'liuyao', 'qimen', 'astrology', 'tarot', 'liuren', 'meihua',
] as const satisfies readonly MethodId[];
```

coming-soon 方法(xiaoliuren/taiyi/qizheng/lenormand/numerology)不在 Schema MethodId 中 — 它们不是 V1 Active,无需 Schema 表达力;如未来进入 Active,需新 CR 扩展。

## 8. FortuneChart Review

- **是否修改**:否(`FortuneChart<T>` 本体未改)。
- **为什么**:已具备 `id/method/createdAt/input/calendar/chart/summary/evidence/warnings`,足以承载 Stage 3 真实八字 Calculator(Test 5 已验证 `BaziChartData` 可装入)。
- `FortuneChartInput` 仅做最小扩展:`useTrueSolarTime?`(见 §9)。

## 9. Input Contract(Stage 3 Input Contract,冻结)

| 字段 | 类型 | 语义 |
|---|---|---|
| `birthDate` | string(YYYY-MM-DD) | 必填 |
| `birthTime` | string(HH:mm) | 必填 |
| `birthPlace` | string | **Stage 3A 暂为 metadata**(记录/展示);不引入经纬度/地理编码/地图服务 |
| `gender?` | 'male' \| 'female' \| 'other' | 可选 |
| `timezone` | string | **IANA timezone 约定**(如 Asia/Shanghai);Schema 暂允许任意 string,不建全球时区库 |
| `useTrueSolarTime` | boolean | **V1 默认 false**(钟表时间);true 暂未实现时 Calculator 必须返回 warning/unsupported;禁止 UI 显示已启用而引擎静默忽略 |

UI 现状:BirthInputForm 已含 useTrueSolarTime 开关(默认 false),提交时随 input 传入;本 Gate 使该输入与 Calculator 契约对齐(Stage 3 若 true 未实现,Calculator 返回 warning)。

## 10. BaziChartData(正式类型,冻结于 packages/schemas/src/bazi.ts)

```ts
type HeavenlyStem = '甲'|'乙'|'丙'|'丁'|'戊'|'己'|'庚'|'辛'|'壬'|'癸';
type EarthlyBranch = '子'|'丑'|'寅'|'卯'|'辰'|'巳'|'午'|'未'|'申'|'酉'|'戌'|'亥';
type WuxingElement = 'wood'|'fire'|'earth'|'metal'|'water';
type TenGod = '比肩'|'劫财'|'食神'|'伤官'|'偏财'|'正财'|'七杀'|'正官'|'偏印'|'正印';

interface BaziPillar { stem: HeavenlyStem; branch: EarthlyBranch }
interface BaziFourPillars { year: BaziPillar; month: BaziPillar; day: BaziPillar; hour: BaziPillar }
interface BaziFiveElements { distribution: Record<WuxingElement, number> }

interface BaziChartData {
  fourPillars: BaziFourPillars;      // 必含(四柱)
  fiveElements?: BaziFiveElements;   // 可选(数量,不做强弱/喜用判定)
  tenGods?: TenGod[];                // 可选(确定性映射;含义属 Knowledge/Interpretation)
  dayun?: unknown;                   // Stage 3B(Golden Cases 验证后进入)
}
```

设计决策:天干地支严格枚举(不做第二套 string+enum);五行只存分布数量(Calculator 输出可确定数据,强弱/喜用属 Interpretation);十神为确定性规则可进入 Calculator 数据;**大运进入 Stage 3B**,不因候选库有 API 就默认可信;神煞/格局/流年/流月不在基础 Schema 范围。

## 11. Calculator Contract(冻结)

```text
Birth Input(FortuneChartInput 字段)
        ↓
MethodAdapter(validateInput → normalizeInput → calculateChart,复用冻结接口)
        ↓
FortuneChart<BaziChartData>(唯一标准输出)
```

- **复用**现有 `MethodAdapter` + `toEngineOutput`(method-core),**不建立第二套 Calculator 接口**。
- **CalculatorTool** 契约(method-core/src/calculator-tool.ts):`{ name, description, inputSchema, execute }`,`createCalculatorTool(adapter)` 生成 `<methodId>_calculate`(纯流程封装,无算法)。
- 禁止 Calculator 返回 HTML / React 组件 / 自然语言分析 / AI Reading;`Reading<T>` 是 Stage 4/5 由 Chart+Knowledge+LLM 组装的结果包装。
- 不新增 Calculator Registry(Stage 3 仅 bazi,YAGNI)。

## 12. Evidence Contract

- **Calculator Evidence**(确定性算法来源,表达“为什么得出这个盘面”):`FortuneChart.evidence` / `FortuneChartEvidence{ rule, source?, confidence? }`(已够用,未改)。
- **Knowledge Source**(古籍/Skill/文档,表达“为什么这样解释”):`KnowledgeEntry`(knowledge.ts,Stage 4 使用)。
- 二者**不得混为一个字段**:本 Gate 以文档约定分层(`FortuneChartEvidence` = Calculator/确定性依据;`KnowledgeEntry` = 解释依据),未建立复杂 RAG 类型系统(最小化)。
- **Warnings**:`warnings: string[]` 承载 输入不完整 / Calculator 功能未支持 / 真太阳时未启用 / 时区默认 / 精度提醒;不用 warnings 表达普通 AI 解读内容。
- **calculationConfidence 语义**:Mock = 0;确定性且已验证 Calculator = 1,表示“计算过程按当前实现完整执行”——是执行/验证可信度元数据,**不是命理准确率**;严禁展示为“八字准确率 100%”。`interpretationConfidence`(Stage 5)与本字段不混淆(ReadingConfidence 三字段分层,未改)。

## 13. Mock Compatibility

- Stage 1-C 的 `BaziMockChartData` 形态已迁移到正式 `BaziChartData`:`bazi-mock-chart.ts`(MOCK_PILLARS + createBaziMockChart)、`bazi-mock-reading.ts`、`BaziChartMock.tsx`(fourPillars/fiveElements)、`BaziReadingFlow.tsx`(tenGods 可选渲染 + useTrueSolarTime 透传)。
- **Mock ↔ Real Provider 互换成立**:同一 `FortuneChart<BaziChartData>` 类型,Stage 3 仅需替换 Provider(createBaziMockChart → 真实 Calculator 输出),**无需重写 UI**(仅 BaziChartMock 的字段访问已按新结构对齐)。
- **Mock 防误导标记全部保留**:`MOCK_ONLY` / `NOT_REAL_CALCULATION` / `calculationConfidence: 0` / 显式 warnings / summary 标题“Mock 盘面” / MockNotice(UI 层)。值虽为正式类型(干支占位),但标记持续存在,不得让 Mock 假装真实。

## 14. Golden Case Readiness

| 方法 | 数量 | 状态 | Stage 3 影响 |
|---|---|---|---|
| bazi | **0 例已核验**(新增 1 个结构模板) | 模板 `golden-001` 显式 `UNVERIFIED` / `expectedStatus: PLACEHOLDER_NOT_GROUND_TRUTH` | **GAP**:Stage 3 允许实现,但最终 “Calculator verified” 必须基于 ≥50 例与权威万年历对拍;在此之前保留 warning |
| liuren | 1(初稿) | UNVERIFIED / PLACEHOLDER | 延后(ADR-007) |
| tarot | 1(初稿) | UNVERIFIED / PLACEHOLDER | 延后 |

- 模板含 case id / method / input / expected(四柱 stem+branch,后续可扩 tenGods/dayun)/ source / verification status / note(满足 §34 最小字段)。
- **未修改既有 Ground Truth**;不伪造 expected;GAP 记录于 tests/golden/README.md 与 PROJECT_STATE Known Issues。

## 15. Dependency Direction

```text
packages/schemas(零依赖,仅 typescript devDep)← 无反向依赖
packages/method-core → packages/schemas(仅类型导入)
apps/web → packages/schemas(types/paths)、packages/ui(源码包)
packages/ui → 无(peer: react/react-dom)

未来:外部计算库(lunar-javascript)→ method-core Adapter → schemas;apps/web 不得直接调用计算库
```

- 审查结论:schemas 不依赖 web/ui;method-core 不依赖 apps/web;UI 不承担 Calculator;Calculator 层不得 import React/Next.js/apps/web(ADR-009 §2.4)。依赖方向合规。

## 16. Validation Results

| 检查 | 结果 |
|---|---|
| `npm run lint` | ✅ PASS(0 error 0 warning) |
| `npm run typecheck`(web + method-core + schemas[含 type-tests] + ui) | ✅ PASS(编译期断言全部成立) |
| `npm run build`(Next compile 模式 + method-core tsc + schemas tsc) | ✅ PASS(exit 0) |
| `node scripts/verify-skeleton.mjs` | ✅ 7/7 PASS |
| `node scripts/verify-schema-gate.mjs`(Gate 专用) | ✅ 6/6 PASS(SCHEMA_METHOD_IDS 全集 / V1 Active 可表达 / liuren 保留 / bazi.d.ts / CalculatorTool 工厂可执行) |
| `git diff --check` | ✅ 干净 |
| `npm test`(vitest) | ⚠️ 不可运行(沙箱 spawn EPERM,已知);`methods.test.ts`(含新增 schemaSupported 断言)留待 CI |

## 17. Existing Warnings(保留)

1. 标准 `next build` 静态导出阶段在沙箱失败 → 使用 `--experimental-build-mode compile`(build:full 供正常环境/CI)。
2. Vitest 不可运行(spawn EPERM)→ verify-skeleton / verify-schema-gate + tsc type-tests 替代;单元测试留 CI。
3. 浏览器视觉验收后补(沙箱无浏览器;首页/双大厅/八字 + reduced-motion,375/768/1440)。
4. npm audit 8 项漏洞为既有依赖告警(Stage 0 已存在),非本 Gate 引入。

## 18. New Warnings(本 Gate 新发现)

1. **bazi Golden Cases GAP**:已核验 0 例(模板已冻结)。Stage 3 最终验收前必须与权威万年历对拍 ≥50 例;在完成前,Verdict 必须保留“Calculator 未完全 verified”warning(§66)。
2. **真太阳时未实现**:契约已定(默认 false;true → warning/unsupported),Stage 3 不得静默忽略;若 Stage 3 实现 true,需新增 Golden Cases 验证。
3. **coming-soon 方法不在 Schema MethodId**:xiaoliuren/taiyi/qizheng/lenormand/numerology 如未来进入 V1 Active,需新 CR 扩展(当前非阻塞)。
4. `packages/schemas` 版本 0.1.0 → 0.2.0(CR-001 标记);schemaVersion 正式化推迟到公开 API/持久化(ADR-009 §3)。

## 19. Scope Check

| 禁止项 | 状态 |
|---|---|
| 安装 lunar-javascript / iztro / flatlib 等 Calculator 依赖 | ✅ 未安装 |
| 真实八字算法(calculateBazi / getFourPillars / calculateTenGods / calculateDayun 实现) | ✅ 未编写(仅冻结接口与类型) |
| 真实 Calculator / API / Skill 链路 | ✅ 未开发 |
| LLM / Prompt / RAG / Embedding / Vector DB / 古籍知识解析 | ✅ 未接入 |
| 数据库 / 登录 | ✅ 未接 |
| UI 重做(水墨/首页/大厅/卡片/动画/Layout) | ✅ 未改(仅 BaziChartMock/BaziReadingFlow 字段访问按新类型对齐的极小适配) |
| 修改 Golden Ground Truth | ✅ 未改(新增模板显式 UNVERIFIED/PLACEHOLDER) |
| 修改历史 Tag / 删除历史 ADR(含 ADR-005) | ✅ 未动 |
| 抢占 ADR-008(预留 liuren 流派) | ✅ 未占用(使用 ADR-009) |

---

## 20. Gate 后 Tag

```text
schema-gate-pass(annotated)
message: Schema Review Gate passed with warnings — ready for Stage 3
```

**完成。停止。不得自动开始 Stage 3(安装依赖/开发 Calculator/回填 Golden Ground Truth/接 AI/Skill/RAG)。**
