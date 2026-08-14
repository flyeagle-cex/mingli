# STAGE 3-A REPORT — Bazi Real Calculator Integration

> 日期:2026-08-14
> Harness 模式:PTC 模式(依赖准入 → Adapter/映射 → 集成 → 验证 → 对拍 pipeline)
> 分支:`stage3-bazi-calculator`(基于 `schema-gate-pass` = 3d8988e)
> 决策依据:ADR-007(首个真实 Calculator = bazi)、ADR-009(冻结契约)、SCHEMA_REVIEW_GATE_REPORT

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE3_B**

> Calculator 基础能力实现稳定(真实四柱/五行/十神/历法元数据),依赖准入通过(MIT),契约/回归/边界自动验证全 PASS。
>
> **Calculator Verification Status = IMPLEMENTED(非 VERIFIED)**:Verified Golden Cases = 0,独立外部对拍(≥50 例权威万年历)待补充;在此之前保留重大 warning:**Independent correctness verification pending**。
>
> 依据 §90/§91:实现正常 + Verified < 50 → PASS_WITH_WARNINGS + IMPLEMENTED;READY_FOR_STAGE3_B 由自动验证质量支撑(成熟库 + 74 例回归自一致性 + 17 项契约/边界断言)。

---

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | `schema-review-gate`(HEAD = 3d8988e = `schema-gate-pass`) |
| 新分支 | `stage3-bazi-calculator`(基于 schema-gate-pass) |
| 历史 tag | stage0-pass … schema-gate-pass 全部保留,未修改 |
| 工作树 | 开始修改前干净 |
| main | 未触碰 |

## 3. Calculator Dependency Admission

| 项 | 值 |
|---|---|
| Library | **lunar-javascript** |
| Repository | https://github.com/6tail/lunar-javascript |
| Package | lunar-javascript(npm) |
| Version | **1.7.7**(`--save-exact` 精确锁定,package-lock 确认) |
| License | **MIT**(npm 元数据 + 仓库 LICENSE 双确认;§七 允许清单) |
| 最近维护 | time.modified = 2025-11-05(活跃) |
| API 能力 | Solar/Lunar/干支/节气/八字(EightChar,含 ShiShenGan)/农历/儒略日;零第三方依赖 |
| TS/JS | JS(UMD/CJS),ESM 具名导入可用;项目内提供最小 .d.ts 声明 |
| 四柱 | ✅ EightChar.getYearGan/Zhi…getTimeGan/Zhi(年=立春 Exact,月=节气 Exact,日=sect 可配,时=五鼠遁) |
| 节气 | ✅ getPrevJieQi/getNextJieQi/getCurrentJieQi |
| 八字/十神 | ✅ getYearShiShenGan 等(本项目自持标准表并交叉验证) |
| 替代候选 | lunar-typescript(同作者同算法,非独立,且更重);solarlunar(功能面小,无八字);自研(违反'不自行简化公式'原则);iztro(紫微,不适用) |
| Known caveats | ① 无官方 TS 类型(已补最小声明);② 日柱 sect=2 默认=晚子时(23:00–23:59)不换日,时干按次日日干起(流派口径待项目冻结,见 §8/§24);③ 服务器时区无关性依赖'本地组件构造'(见 §8) |
| 决策 | **准入通过并安装**(与 TIME_ENGINE_SPEC/METHOD_REGISTRY 候选一致;License 合规;无废弃/API 断裂迹象) |

## 4. Architecture

```text
BirthInput(web 表单)
  ↓ POST /api/calculators/bazi(Server Route Handler,nodejs runtime)
Input Validation(normalize-input.ts:严格日期/时间/时区/真太阳时拒绝)
  ↓
BaziAdapter(adapter.ts,实现冻结 MethodAdapter,method-core Router 注册)
  ↓
calculator.ts → lunar-javascript@1.7.7(Lunar.fromDate + EightChar)
  ↓
mapper.ts(四柱枚举校验/五行=干支+地支本气/十神=天干对日主)
  ↓
BaziChartData(packages/schemas 冻结结构)
  ↓
FortuneChart<BaziChartData>(fortune-chart.ts 组装:id/input/calendar/chart/evidence/warnings)
  ↓
apps/web(BaziChart 组件 + InterpretationTabs[解读仍 Mock] + FollowUpChat[Mock])
```

依赖方向:`apps/web → method-core → lunar-javascript → schemas`;Calculator 未进入浏览器 bundle(服务端 Route Handler);UI 不直接 import 第三方库(§九 合规)。

## 5. Input Contract(实际行为)

| 字段 | 类型 | 行为 |
|---|---|---|
| `birthDate` | string YYYY-MM-DD | 必填;严格正则 + 真实日历校验;`2026-02-30` → 400(不自动纠正);支持范围 1900–2100(超出 → 400 out_of_range) |
| `birthTime` | string HH:mm | 必填;严格正则(00:00–23:59);`25:99` → 400 |
| `birthPlace` | string | 可选;**metadata**(不参与计算,不引入经纬度/地理编码) |
| `gender` | male\|female\|other | 可选枚举 |
| `timezone` | string(IANA) | 可选;缺失 → 默认 Asia/Shanghai + warning;非法 IANA(如 Mars/Olympus)→ 400;不建立全球时区库 |
| `useTrueSolarTime` | boolean | **仅 false 正式支持**;true → 400(unsupported_true_solar_time),不静默忽略(§六) |

## 6. True Solar Time

- **supported? 否**(Stage 3-A 未实现)。
- **行为**:`useTrueSolarTime: true` 在输入校验阶段**明确拒绝**(400 + code `unsupported_true_solar_time`,消息'真太阳时在 Stage 3-A 暂未实现,请保持关闭后重新提交')。
- 前端提示同步更新:表单高级设置说明'启用将无法完成排盘'。UI 显示已启用而引擎静默忽略的情况**不存在**(ADR-009 §2.1 合规)。

## 7. Four Pillars

- 年柱:`ec.getYearGan()/getYearZhi()`(EightChar Exact = 立春换年)。
- 月柱:`ec.getMonthGan()/getMonthZhi()`(节气切月,月干五虎遁)。
- 日柱:`ec.getDayGan()/getDayZhi()`(sect=2 默认,子正换日)。
- 时柱:`ec.getTimeGan()/getTimeZhi()`(五鼠遁;23:00–00:59 子时)。
- 全部经 `mapFourPillars` 做天干/地支枚举校验后写入 `BaziChartData.fourPillars`(不再出现 `甲 (MOCK)` 形态)。

## 8. Calendar Convention(报告重点,源自库源码 + 运行时实证)

| 规则 | lunar-javascript@1.7.7 行为 | 本项目记录 |
|---|---|---|
| 年界 | `_computeYear` 以**立春交节时刻**换八字年(`getYearGanExact`) | yearBoundary = 'lichun';例:2024-02-04 16:00 → 癸卯年,17:00 → 甲辰年(立春 16:27) |
| 月柱 | 按**节气(节)切月**(12 节:立春/惊蛰/清明/立夏/芒种/小暑/立秋/白露/寒露/立冬/大雪/小寒),月干五虎遁 | monthRule = 'jieqi';例:2024-02-04 16:00 → 乙丑月,17:00 → 丙寅月 |
| 日界 | 公历**午夜(00:00)换日**(子正换日) | dayStartRule = 'zizheng';例:2000-01-01 23:59 日柱 = 戊午,2000-01-02 00:00 = 己未 |
| 晚子时 | 23:00–23:59 日柱**不换日**;时柱天干按**次日日干**起五鼠遁(库内部 dayGanIndexExact+1) | 例:2000-01-01 23:30 日=戊午,时=甲子(次日己日 起甲子);已加晚子时 warning(流派口径未冻结,见 §24) |
| 时柱 | 23:00–00:59 为子时;各时辰两小时(01:00–02:59 丑 … 21:00–22:59 亥) | 五鼠遁;时干由日干决定 |
| 时区 | 库读取 Date 的**本地组件**;本项目以 `new Date(y, m-1, d, hh, mm)` 本地组件构造(服务器时区无关),即用户输入的**钟表时间**直接参与计算(不转 UTC) | timezone 仅用于校验/记录;相同墙钟不同 IANA 时区 → 相同盘(回归 fixture timezone 组验证) |
| 范围 | 干支为纯算法,库实测 1899/2101 不抛错 | 本项目保守限制 1900–2100(超出拒绝,TIME_ENGINE_SPEC 建议一致) |

## 9. Five Elements

- 语义(明确):`fiveElements.distribution` = **四柱 8 字计数** = 天干×4(按天干五行)+ 地支×4(按**地支本气**五行),合计恒为 8。
- 不含藏干;不做强弱/喜用判定(属 Interpretation 层)。
- 实现:本项目常量表(STEM_ELEMENT / BRANCH_MAIN_QI),与 lunar-javascript `WU_XING_GAN/WU_XING_ZHI` 一致(交叉验证)。
- UI 五行分布直接渲染真实数值;缺失时显示 '—'。

## 10. Ten Gods

- 语义(明确):`tenGods: TenGod[4]` = [年干十神, 月干十神, 日干十神, 时干十神],全部基于**日主(日干)**与四柱天干的五行生克+阴阳映射;日干对自身 = 比肩。
- 不含地支藏干十神(留待后续阶段)。
- 十神**名称** = Calculator 确定性数据;十神**含义/人生解释** = Knowledge/Interpretation(Stage 4/5),二者明确分界(§30 合规)。
- 实现:本项目标准十神表,与 lunar-javascript `LunarUtil.SHI_SHEN` 交叉验证。

## 11. BaziChartData

- 严格使用冻结结构(packages/schemas/src/bazi.ts):`fourPillars`(必填)+ `fiveElements.distribution` + `tenGods`。
- `dayun` 字段**未填充**(Stage 3-B);库返回的神煞/纳音/胎元/命宫等**全部忽略**,不透传(§十九/§三十二 合规)。

## 12. FortuneChart(实际结构)

```jsonc
{
  "id": "bazi-<uuid>", "method": "bazi", "createdAt": "ISO",
  "input": { "birthDate", "birthTime", "birthPlace", "gender", "timezone", "calendar": "solar", "useTrueSolarTime": false },
  "calendar": { "engineVersion": "bazi@0.1.0", "library": "lunar-javascript", "libraryVersion": "1.7.7",
                  "solarDate", "solarTime", "timezone", "lunarDate", "jieqi": { previous, next },
                  "dayStartRule": "zizheng", "yearBoundary": "lichun", "monthRule": "jieqi" },
  "chart": { "fourPillars", "fiveElements.distribution", "tenGods" },
  "summary": { "title": "八字 · 排盘(Beta)" },
  "evidence": [ { rule, source, confidence } ],
  "warnings": [ ... ]
}
```

## 13. Evidence(Calculator Evidence)

- 4 条确定性依据(buildBaziEvidence):① 四柱由 lunar-javascript@1.7.7 EightChar 计算;② 历法口径(年=立春/月=节气/日=子正/时=五鼠遁);③ 五行分布计数口径;④ 十神映射口径。
- source 记录 `calculator library + version` / `project-rule`,**无任何古籍解释、无 'AI says…'**(§33/§34 合规)。
- Evidence 与 Knowledge(Stage 4)分离:本层只表达'为什么得出盘面数据'。

## 14. Warnings(运行时,可被 UI/日志消费)

1. `bazi_golden_unverified`(恒加):'独立正确性验证待完成(Verified Golden Cases = 0):结果仅供文化探索参考,不代表已验证准确。'
2. `bazi_late_zi_convention`(仅 23:00–23:59):晚子时规则采用 lunar-javascript 默认 sect=2(日柱不换日/时干按次日日干),流派口径未在项目冻结,结果仅供参考。
3. `bazi_timezone_default`(仅缺时区时):默认 Asia/Shanghai。
- 均写入 `FortuneChart.warnings`(字符串数组),UI 结果区以 Beta 提示呈现,不丢失(§三十五 合规)。

## 15. Mock → Real

- **UI 未重写**:仅 `BaziChartMock.tsx → BaziChart.tsx` 重命名(组件签名不变,Real/Mock 同结构渲染);BaziReadingFlow 由 '本地 Mock + setTimeout(1100)' 改为 'fetch /api/calculators/bazi'(真实生命周期,无人为 delay,§76/§77 合规)。
- **Mock Provider 保留**:`BAZI_CALCULATOR_MODE=mock` 时 API 返回 `createBaziMockChart`(保留 MOCK_ONLY/NOT_REAL_CALCULATION/confidence 0/warnings/MockNotice);默认 `real`。
- **切换方式**:简单环境变量(.env.example 同步),无插件系统。
- **Real 失败不回退 Mock**:真实路径抛错 → 前端 ErrorState(role=alert),禁止静默 fallback(§72/§73 合规)。

## 16. UX(真实与演示的明确区分)

- 命盘区:真实 Calculator 输出;header 显示 **'排盘引擎 Beta · 真实确定性计算,Golden Cases 对拍待完成'**(real)或默认 MockNotice(mock)。
- 解读区(轻解读/专业):继续明确 **'演示解读 · 尚未接入 AI'**(Interpretation 仍 Mock;Calculator 真实 ≠ Interpretation 真实,§43 合规)。
- 专业命盘页:十神 = 真实;大运 = 'Stage 3-B 接入';依据 = 渲染真实 Calculator Evidence。
- Chat:仍 Mock(不发送 chart JSON 给任何 LLM,§44 合规)。
- 无障碍保持:form labels/aria-invalid/loading aria-live(LoadingState)/ErrorState(role=alert)/键盘/Tabs/reduced-motion 无回退(§75 合规)。
- 重新填写 → 重新提交重新计算(§78 合规)。

## 17. Golden Cases

| 指标 | 值 |
|---|---|
| Total | 75(74 回归 + 1 结构模板) |
| Verified(外部对拍) | **0** |
| Unverified | 75 |
| Pass(VERIFIED+REGRESSION) | 74 |
| Fail | 0 |
| Skip(UNVERIFIED/PLACEHOLDER) | 1 |
| 覆盖分类 | 普通 20 / 节气边界 24 / 年界 5 / 子时·午夜 10 / 闰年·特殊 5 / 时区 10 |

- `tests/golden/bazi/regression.json`(74 例,**REGRESSION 自一致性,非 Ground Truth**,§48 明确定义):由本 Calculator 生成,仅验证确定性/回归/契约。
- runner:`node scripts/verify-bazi-golden.mjs`;UNVERIFIED 一律 SKIP,不得当 PASS(§82 合规)。
- 合法 Ground Truth 来源纪律见 TEST_STRATEGY §6;未伪造 expected(§47/§48 合规)。

## 18. Verification Status

**IMPLEMENTED**(非 VERIFIED、非 PARTIALLY_VERIFIED):
- Calculator 基础能力已实现并通过自一致性/契约/边界自动验证;
- Verified Golden Cases = 0 → 依 §90/§91 **不得标 VERIFIED**;
- 转为 VERIFIED 的条件:≥50 例与权威万年历对拍且全 PASS(Stage 3-B 范畴)。

## 19. Tests(自动化)

| 组 | 内容 | 载体 |
|---|---|---|
| 输入解析 | 合法/非法日期(2026-02-30)/非法时间(25:99)/IANA 时区/缺时区默认 | verify-bazi-calculator.mjs |
| useTrueSolarTime | true → 拒绝(unsupported_true_solar_time) | 同上 |
| 输出契约 | method/四柱枚举/五行合计=8/十神长度=4/无 MOCK 标记/warnings 形状/provenance | 同上 |
| FortuneChart 组装 | id/input/calendar/evidence/warnings/确定性(两次一致) | 同上 |
| 边界 | 23:00/23:59/00:00/00:01/晚子时行为;立春前后;节气前后(回归 fixture 覆盖) | verify-bazi-calculator + verify-bazi-golden |
| Golden runner | VERIFIED/REGRESSION 比对,UNVERIFIED SKIP,分类统计 | verify-bazi-golden.mjs |

## 20. Validation Results

| 检查 | 结果 |
|---|---|
| `npm run lint` | ✅ PASS(0 error 0 warning) |
| `npm run typecheck`(web + method-core + schemas[含 type-tests] + ui) | ✅ PASS |
| `npm run build`(Next compile + method-core + schemas) | ✅ PASS(路由 /api/calculators/bazi 在产物中) |
| `node scripts/verify-skeleton.mjs` | ✅ 7/7 |
| `node scripts/verify-schema-gate.mjs` | ✅ 6/6 |
| `node scripts/verify-bazi-calculator.mjs` | ✅ 17/17 |
| `node scripts/verify-bazi-golden.mjs` | ✅ 74 PASS / 0 FAIL / 1 SKIP |
| `npm test`(vitest) | ⚠️ 沙箱 spawn EPERM(已知);留 CI |
| `git diff --check` | ✅ 干净 |
| API 运行时联调 | ⚠️ dev server 在沙箱 spawn EPERM;已验证:路由编译进构建 + Calculator 逻辑 17/17;正常环境需 curl/浏览器复核(见 §23) |

## 21. Security / Privacy

- 无出生信息持久化(无数据库);无上传第三方服务;无日志泄漏(无 console.log 用户输入,调试日志已清理,§64 合规)。
- Calculator 运行于服务端 Route Handler;错误响应只返回 code/message,不泄漏 stack trace 与内部对象(§56 合规);计算失败显式报错,不吞异常返回空盘(§57 合规)。

## 22. Dependency Audit

- `npm audit --json`:8 项(3 moderate / 4 high / 1 critical),**全部为既有 dev 工具链**(vitest/vite/vite-node/esbuild/postcss/sharp/next-dev),与 Schema Gate 记录一致;**pre-existing**。
- lunar-javascript 零第三方依赖,**未引入任何新漏洞**(`npm audit` 漏洞列表不含 lunar-javascript)。
- 版本锁定:package-lock.json 中 lunar-javascript = 1.7.7(精确,§58 合规)。

## 23. Existing Warnings(保留有效项)

1. 标准 `next build` 静态导出 / dev server 在沙箱受限(compile 模式构建;dev spawn EPERM)——正常环境需补 API 联调与浏览器视觉验收。
2. Vitest 不可运行(spawn EPERM)→ tsc + node 验证脚本替代;CI 补 vitest/Playwright。
3. 浏览器视觉验收后补(375/768/1440 + reduced-motion)。
4. 大六壬流派口径 ADR-008 预留,本阶段未触碰。

## 24. New Warnings(本阶段)

1. **Golden Gap**:Verified = 0 → Calculator 状态 IMPLEMENTED;≥50 例权威万年历对拍前不得宣称 VERIFIED。
2. **晚子时流派口径未冻结**:库采用 sect=2(23:00–23:59 日柱不换日、时干按次日日干起);项目未冻结该口径(待后续 ADR),已通过 warning 明示。
3. **真太阳时未实现**:true 被拒绝(契约合规);如 Stage 3-B 实现需补充 Golden Cases 验证。
4. **库限制**:lunar-javascript 无官方类型(已补最小 .d.ts);出生年份限制 1900–2100。
5. **regression fixtures 非 Ground Truth**:74 例仅自一致性,不得被误用为外部基准。

## 25. Scope Check

| 禁止项 | 状态 |
|---|---|
| 大运/起运/流年/流月/格局/旺衰/调候/神煞 | ✅ 未实现(`dayun` 未填充) |
| 真实 Interpretation / LLM / Prompt / RAG / 知识库 | ✅ 未接入(解读与 Chat 仍 Mock) |
| 数据库 / 登录 / 第三方上传 / 地理编码 | ✅ 未接 |
| 其它 Calculator(ziwei/liuyao/qimen/liuren…) | ✅ 未实现(仅 bazi;liuren 未触碰) |
| 修改冻结 Schema / ADR / Golden Ground Truth | ✅ 未发生 |
| Stage 4 / Stage 3-B 范围 | ✅ 未开始 |
| UI 重做(水墨/首页/大厅/动画) | ✅ 未发生(仅 BaziChart 重命名 + 结果区最小适配) |

---

## Checkpoint

```text
stage3a-pass(annotated)
message: Stage 3-A Bazi real calculator integration passed with warnings
```

**完成。停止。不得自动开始 Stage 3-B(大运/起运/顺逆排/更多时间边界/Golden Cases 扩充)。**
