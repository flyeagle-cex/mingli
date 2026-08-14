# STAGE 1-C REPORT — 八字完整 UX Prototype(Mock Only)

> 日期:2026-08-14
> 分支:`stage1-ui-prototype`(基于 `stage1b-pass` tag)
> Harness 模式:标准模式

---

## 1. Summary

Stage 1-C 将 `/method/bazi` 从 Placeholder 升级为**八字完整 UX Prototype(Mock Only)**,形成第一条完整的 `Method → Input → Reading → Interpretation → Chat` 前端产品链路:

- 方法介绍(Hero / 简介 / 适合探索 / 简单原理 / 文化提示);
- `BirthInputForm`(出生日期/时间/地点必填 + 性别 + 高级设置,可复用给紫微/占星);
- Reading Flow 状态机(`idle → loading → result`);
- Mock 八字命盘(四柱 + 五行分布,全部 MOCK 标记);
- 轻解读 / 专业命盘双模式(Tabs 复用 Stage 1-A 组件);
- Evidence「依据」区域占位(为 Stage 3/4 真实 Calculator 与 Knowledge 预留);
- Follow-up Chat(Mock Conversation,固定回复,不调用任何 API)。

**本阶段无任何真实排盘、LLM、RAG、数据库、登录。**

---

## 2. Modified Files

### 新增

```text
apps/web/src/mocks/bazi/
├── bazi-mock-chart.ts          # FortuneChart<BaziMockChartData>(MOCK_ONLY)
├── bazi-mock-reading.ts        # Reading<BaziMockChartData>(MOCK_ONLY)
└── bazi-mock-conversation.ts   # ChatMessage 工厂(MOCK_ONLY)

apps/web/src/components/forms/BirthInputForm.tsx   # 出生信息表单(可复用)
apps/web/src/components/reading/
├── MockNotice.tsx              # 演示模式提示
├── InterpretationTabs.tsx      # 轻解读/专业命盘切换(复用 Tabs)
└── FollowUpChat.tsx            # 继续探索对话(Mock,可复用)
apps/web/src/components/bazi/
├── BaziChartMock.tsx           # 八字命盘原型(八字专属)
├── BaziReadingFlow.tsx         # 流程状态机 + 结果区
└── BaziMethodPage.tsx          # 八字完整页面
```

### 修改

```text
apps/web/src/app/method/[slug]/page.tsx  # bazi → BaziMethodPage;其他方法保持 Placeholder
```

---

## 3. Bazi Method Page(`/method/bazi`)

页面结构(按序):

```text
Page Hero(八字 · 四柱 + 标签:东方术数/出生信息型/V1)
↓
八字简介(面向普通大学生,先不堆术语)
↓
适合探索什么(自我认识/学习方式/职业方向/人际关系/阶段趋势)
↓
简单原理(四柱 = 年/月/日/时干支,五行/十神观察框架)
↓
文化提示(传统术数文化表达,非确定性判断)
↓
开始探索(提示当前为界面原型)
↓
BirthInputForm
↓
Loading(Mock 延迟)
↓
Mock Reading Result(本次探索 + 命盘 + 解读 Tabs + Chat)
```

不进入页面即显示复杂表单;信息介绍在前,表单在后。

---

## 4. Birth Input Form

位置:`apps/web/src/components/forms/BirthInputForm.tsx`(**可复用**,非 BaziForm)

| 字段 | 类型 | 必填 | 校验 |
|---|---|---|---|
| 出生日期 | `input type="date"` | ✅ | 非空 + 合法日期(YYYY-MM-DD) |
| 出生时间 | `input type="time"` | ✅ | 非空 + 合法时间(HH:mm) |
| 出生地点 | 文本(`江苏 南京`) | ✅ | 非空 + 去除首尾空格 |
| 性别 | Select | 条件 | 八字当前显示 |

高级设置(可折叠):时区(默认 Asia/Shanghai)+ 真太阳时(默认关闭),明确标注「当前仅界面原型,不参与真实计算」。

**无障碍**:label htmlFor 关联、`aria-describedby`(Input 组件内置)、`aria-invalid`、错误非纯颜色、提交失败聚焦首个错误字段。

统一类型 `BirthInput` 与 Stage 0 `FortuneChartInput` 字段对齐(birthDate/birthTime/birthPlace/gender/timezone),未制造第二套冲突 Schema。

---

## 5. Reading Flow State

```ts
type ReadingFlowState = 'idle' | 'loading' | 'result';
```

实现于 `BaziReadingFlow.tsx`,使用 **React local state**(未引入 Redux/Zustand):

- `idle`:显示表单;
- `loading`:LoadingState,文案按步骤变化(正在整理出生信息…… / 正在生成命盘原型…… / 正在准备解读……),**极短 Mock 延迟(约 1.1s),不制造 5-10 秒延迟**;
- `result`:显示「本次探索」(用户输入摘要 + 演示模式标记)+ Mock 命盘 + 解读 Tabs + Chat。

刷新 `/method/bazi` 结果状态可丢失(本阶段无持久化,符合设计)。

---

## 6. Mock Data

严格遵循 Stage 0 冻结 Schema(未发明 BaziUiReading 等第二套结构):

| 文件 | 遵循 Schema | Mock 标记 |
|---|---|---|
| `bazi-mock-chart.ts` | `FortuneChart<BaziMockChartData>` | `MOCK_ONLY` + `NOT_REAL_CALCULATION` + warnings 显式声明 |
| `bazi-mock-reading.ts` | `Reading<BaziMockChartData>` + `Interpretation` | 同上 + `calculationConfidence: 0` + `evidenceCoverage: 0` + `interpretationConfidence: 0` |
| `bazi-mock-conversation.ts` | `ChatMessage` 工厂 | `MOCK_ONLY` + `MOCK_CHAT_REPLY` 固定文案 |

命盘干支显式写 `甲 (MOCK)` / `乙 (MOCK)` 等,warnings 含「该命盘为 Stage 1-C UI Prototype,不代表任何真实八字计算结果。」

---

## 7. Bazi Chart Prototype

`BaziChartMock.tsx`(八字专属):

- **四柱**:年柱/月柱/日柱/时柱,每柱天干+地支(全部 MOCK);移动端 2×2,桌面 4 列;
- **五行分布**:木/火/土/金/水,值均为 `MOCK`(不计算真实五行数量);
- 无 Canvas、无 SVG 墨水模拟。

---

## 8. Interpretation

- **轻解读**:复用 `InterpretationTabs` → 展示核心特征/学习方式/人际关系/职业倾向/当前阶段/行动建议 6 个模块,每模块显式标注「(MOCK) 演示文字,仅用于展示版式」;
- **专业命盘**:十神(MOCK)+ 大运(占位)+ 结构关系;
- **依据(Evidence)区域**:显示「暂无真实规则依据。Stage 1-C 使用 Mock Data,Stage 3/4 后由真实 Calculator 与 Knowledge Layer 提供。」——为未来接入 `FortuneChart.evidence` 预留。

---

## 9. Follow-up Chat

`FollowUpChat.tsx`(可复用,未来六种方法共用):

- 快捷问题:学习 / 职业 / 人际关系 / 当前阶段 / 详细解释;
- Textarea placeholder「输入你想继续了解的问题……」,带 label(继续提问,sr-only);
- 用户输入 → 固定 Mock 回复「这是 Stage 1-C 的对话界面演示。真实解读将在后续 AI 阶段接入。」;
- **不调用任何 API、不根据盘面伪装生成结论、不建立 LLM Provider**;
- 400ms 极短 Mock 延迟仅演示状态切换。

---

## 10. Responsive

通过构建产物静态验证(与 Stage 1-B 相同方法):

| 视口 | 验证项 | 结果 |
|---|---|---|
| 375px | 表单单列、命盘 2×2 可读、Tabs 可横向滚动不溢出、Chat 可用、CTA ≥ 触控尺寸 | ✅ |
| 768px | 表单 md:grid-cols-2、命盘 2×2 | ✅ |
| 1440px | Container max-w-6xl 控制宽度、结果页不无限拉宽 | ✅ |

CSS 产物确认 `@media 640px/768px`、`grid-template-columns`、`prefers-reduced-motion` 规则齐全。浏览器实测继续作为 warning(沙箱无浏览器)。

---

## 11. Accessibility

- ✅ label 与 input 正确关联(htmlFor)
- ✅ 错误 aria-describedby + aria-invalid(Input 组件内置,非纯颜色)
- ✅ 键盘可完成整个表单(原生 input/select/button)
- ✅ Tabs 键盘可用(ARIA tabs pattern,Stage 1-A 实现)
- ✅ Chat Textarea 有 label(sr-only 但可读)
- ✅ Loading `role="status"` + `aria-live="polite"`(LoadingState 组件内置)
- ✅ Mock Warning 以 `role="note"` 可被阅读
- ✅ Focus Visible 保留(focus-visible:ring)

---

## 12. Validation Results

| 检查 | 结果 |
|---|---|
| `npm run lint` | ✅ PASS(0 error 0 warning) |
| `npm run typecheck` | ✅ PASS(web + ui + schemas + method-core 全通过) |
| `npm run build` | ✅ PASS(Next compile 模式 exit 0,含 /method/[slug] 路由) |
| `node scripts/verify-skeleton.mjs` | ✅ 7/7 PASS |
| `git diff --check` | ✅ 干净 |
| 构建产物内容验证 | ✅ 八字页面全部文案/表单/Mock 标记/解读 Tabs/Chat 均在产物中 |

---

## 13. Existing Warnings(继续追踪)

1. 标准 `next build` 静态导出受沙箱限制(`--experimental-build-mode compile` 已验证,`build:full` 供正常环境/CI)。
2. 组件单元测试环境问题(Vitest spawn EPERM)。
3. Product Config Test(`methods.test.ts`)CI 待跑。
4. Browser Responsive 实测待正常环境补做。
5. CR-001(Schema MethodId 扩展 ziwei/liuyao/qimen)待 Stage 3 前处理。

---

## 14. New Warnings

1. **Bazi Flow 单元测试未运行**:测试建议(表单校验/流程状态/calculationConfidence)未写成文件(Vitest 沙箱不可用,按指示不折腾测试环境);建议在 Vitest 环境恢复或 CI 时补 `BirthInputForm` 与 Bazi Flow 测试。
2. **浏览器交互实测待补**:完整 Flow(填写→提交→Loading→结果→切换 Tabs→追问)需正常环境浏览器验证;本阶段以代码审查 + 构建产物验证完成。

---

## 15. Scope Check

| 禁止项 | 状态 |
|---|---|
| lunar-javascript | ✅ 未接 |
| 真实八字算法(干支/节气/真太阳时/大运) | ✅ 未实现(全部 MOCK 占位) |
| 真太阳时计算 | ✅ 未计算(仅 UI 开关) |
| LLM / OpenAI / DeepSeek | ✅ 未接 |
| RAG / Vector DB | ✅ 未接 |
| Database / 持久化 | ✅ 未接(刷新结果可丢失) |
| Login / 用户历史 / 支付 | ✅ 未做 |
| 其他方法 Full UX(ziwei/liuyao/qimen/astrology/tarot) | ✅ 未做(保持 Placeholder) |
| Stage 2(水墨视觉)/ Stage 3(引擎) | ✅ 未开始 |

---

## 16. Recommended Next Stage

**READY_FOR_STAGE2**

依据:八字完整 UX 链路可用;Mock 严格遵循冻结 Schema;验证全 PASS;Scope Check 全部合规;Warnings 均为已知/环境限制,不阻塞。

Stage 2 建议范围:正式水墨视觉强化(全局),随后可按「复制 bazi UX 架构」的方式逐个升级其余方法。

---

# STAGE 1-C VERDICT:**PASS_WITH_WARNINGS** / **READY_FOR_STAGE2**

> 依据:`/method/bazi` 完整 UX Prototype 可用(方法介绍/BirthInputForm/校验/Loading/Mock 命盘/轻解读/专业命盘/Tabs/Mock Chat/重新填写);Responsive 与 Accessibility 基础通过;冻结 Schema 未破坏;lint/typecheck/build/skeleton/diff-check 全 PASS;无真实排盘/LLM/Scope Creep。
>
> Warnings(不阻塞):① 标准 next build 沙箱限制;② 组件/流程单元测试未运行(Vitest 沙箱);③ 浏览器交互实测待补;④ CR-001 待 Stage 3 前处理。

**完成。停止。不得自动开始 Stage 2。**
