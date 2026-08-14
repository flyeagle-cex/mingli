# STAGE 3-B REPORT — Bazi Verification + Convention Freeze + Dayun Extension

> 日期:2026-08-14
> Harness 模式:PTC 模式(独立验证 → 口径冻结 → Dayun 扩展 → 回归)
> 分支:stage3b-bazi-verification(基于 stage3a-pass = 1cff76f)
> 决策依据:ADR-010(日界/晚子时冻结)、ADR-009、STAGE3_A_REPORT

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE4**

> 四柱已获 ≥50 例(实际 56 例)**独立 VERIFIED** Golden Cases,0 FAIL;晚子时/日界流派已冻结(ADR-010);Stage 3-A 全部回归通过;Dayun 已实现且结构/方向规则验证通过。
>
> 保留 Warning:① Dayun 独立数值对拍(起运岁数/大运干支外部基准)待补 → Dayun = IMPLEMENTED;② 沙箱 dev server/vitest 不可用;③ 浏览器视觉验收后补。

## 2. Calculator Verification Status(分项)

| 能力 | 状态 | 依据 |
|---|---|---|
| Four Pillars | **VERIFIED** | 56 例独立 Golden(≥2 独立实现/独立规则一致,实时复核),0 FAIL |
| Five Elements | **VERIFIED(派生)** | 由已验证四柱经冻结口径(8 字=天干×4+地支本气×4)确定性映射;与库 WU_XING_GAN/ZHI 一致 |
| Ten Gods | **VERIFIED(映射规则)** | 本项目标准十神表与 lunar-javascript SHI_SHEN **100 组合全表一致**(verify-bazi-calculator);由已验证日主确定性派生 |
| Dayun | **IMPLEMENTED**(结构验证通过) | direction 规则(阳男阴女顺/阴男阳女逆)断言、虚岁一致、每步 10 年单调;起运/干支**数值独立对拍待补** |
| 真太阳时 | 未实现(保持拒绝,ADR-009) | — |

## 3. Independent Golden Cases

| 指标 | 值 |
|---|---|
| Total | 131(56 VERIFIED + 74 REGRESSION + 1 模板) |
| Verified | **56** |
| Pass | 130(56 VERIFIED + 74 REGRESSION) |
| Fail | **0** |
| Skipped | 1(UNVERIFIED 模板) |

| 分类(§5) | 数量 |
|---|---|
| NORMAL | 15 |
| LICHUN_BOUNDARY | 7 |
| JIEQI_BOUNDARY | 12 |
| MIDNIGHT | 8 |
| YEAR_BOUNDARY | 5 |
| LEAP_SPECIAL | 4 |
| SHICHEN_BOUNDARY | 5 |
| 小计 | **56 VERIFIED** |

- 存储:tests/golden/bazi/verified.json(每例含 input/expected/source(name/type/reference/checkedAt/notes))。
- runner:node scripts/verify-bazi-golden.mjs — VERIFIED 用例除比对 expected 外,**实时独立复核**(solarlunar 独立历法库 + 儒略日日柱公式 + 五鼠遁时柱规则);独立复核不一致 → FAIL(阻塞,须调查,§6 合规)。
- **VERIFIED 含义**:expected 非本项目 Calculator 自生成;由≥2 独立实现/独立规则一致得出。

## 4. Golden Sources(来源与核验方式)

| 来源 | 类型 | 核验方式 |
|---|---|---|
| solarlunar@3.1.0(ISC,作者 yize,独立代码库;根 devDependency,**验证专用,不进生产**) | independent-calculator | 年/月/日柱与其 gzYear/gzMonth/gzDay 逐例比对;节当日交节前年/月格不纳入(convention difference:按日切 vs 按时刻切) |
| 儒略日公式(格里高利 JDN + 60 循环) | independent-rule | 日柱第三独立源;锚点 1900-01-01=甲戌、2000-01-01=戊午(公开万年历惯例),与两库跨全部样本一致 |
| 五鼠遁时柱公式 | independent-rule | 时干 =(日干序 %5*2 + 时辰序)%10;晚子时按次日日干(ADR-010 口径) |
| 公开历史记录锚点 | manual/public | 2000-01-01=戊午、2024-02-10=甲辰等与两库一致;待人工复核转正式引用 |
- 无 LLM 生成 expected;未复制付费/版权不明资料;仅保存必要事实字段+来源信息(§32/§47 合规)。

## 5. Convention ADR(流派冻结)

新增 **ADR-010-bazi-day-boundary-and-late-zi-convention.md**(未占用预留的 ADR-008):

| 项 | 冻结口径 |
|---|---|
| 日柱换日点 | 00:00(子正换日) |
| 子时范围 | 23:00–00:59 |
| 23:00–23:59 日柱 | 当天(不换日) |
| 时干 | 五鼠遁;晚子时时干按**次日日干** |
| V1 流派切换 | 不提供(单一口径,差异透明记录) |

- 与 solarlunar 的按日/按时刻切年切月差异 = **convention difference,非 bug**(§11 合规);Golden 对拍已按此处理。
- Golden Cases 按该口径验证;Calculator 保持 lunar-javascript sect=2 默认,不 patch 库(§10 合规)。

## 6. Dayun Architecture

```text
BirthInput(含 gender)
  ↓
Bazi Calculator(EightChar 四柱)
  ↓
Dayun Calculator(ec.getYun(gender):Yun.isForward / getStartSolar / getDaYun)
  ↓
Mapper(干支枚举校验 → BaziDayunCycle)
  ↓
BaziChartData.dayun(direction / startAge / startDate / cycles)
  ↓
FortuneChart<BaziChartData>(evidence 增加大运规则条目)
```

- 方向规则(ADR-010 断言):阳年男/阴年女 → 顺排;阴年男/阳年女 → 逆排(library Yun.isForward)。
- 起运(库算法,源码实证):顺排 → 出生到**下一节**距离;逆排 → 出生到**上一节**距离;3 天=1 年、1 天=4 月、1 时辰=10 天;输出 起运年/月/日/时。
- 大运干支:从月柱顺/逆推演,每步十年;DaYun[0](起运前,无干支)不进 cycles。
- 年龄表达:**虚岁**(cycles[0].startAge === startYear − 出生年 + 1,已验证);startDate = 起运公历日期(YYYY-MM-DD)。
- gender 缺失或 other → dayun 省略 + warning(不伪造);晚子时与大运可同时输出。

## 7. Dayun Rules(记录)

1. 顺逆:由**年干阴阳 × 性别**决定(阳男阴女顺,阴男阳女逆)。
2. 起运:出生时刻与相邻**节**(12 节)的时间距离,按 3天=1年 / 1天=4月 / 1时辰=10天 折算(库算法;时辰差、天数差见 lunar.js 源码实证)。
3. 周期:每步 10 年(虚岁差 9,公历年差 9);cycles 含 startYear/endYear/startAge/endAge。
4. 时间精度:输入精确到分钟;起运按节时刻(含时分秒)计算。

## 8. Schema Changes(最小增量)

- packages/schemas/src/bazi.ts:新增 BaziDayunCycle(stem/branch/startAge/endAge/startYear/endYear)与 BaziDayun(direction/startAge/startDate/cycles);BaziChartData.dayun 由 unknown → BaziDayun(可选)。
- **未加入**流年/流月/流日/神煞/胎元/命宫/十二长生/纳音解释/格局/喜用神(§17 合规)。
- schemas 版本 0.2.0 → 0.3.0(CR/ADR-010 变更标记)。

## 9. UI Changes

- 八字页**专业命盘**新增「大运」区块:顺/逆排 + 起运岁(虚岁)+ 起运日期 + 每步干支与岁数/年份列表(ink-panel 样式,Stage 2 视觉系统未改)。
- 未提供性别(或 other)→ 显示「需提供性别;当前未提供(或为其他),暂不计算大运。」
- 「依据」区自动渲染新增的大运 Calculator Evidence。轻解读(§10)未动。
- API POST /api/calculators/bazi 输出向后兼容(dayun 为 chart.chart 可选字段)。

## 10. Remaining Mock(明确)

- **Interpretation(轻解读/专业文字)** 仍 Mock('演示解读 · 尚未接入 AI')。
- **Follow-up Chat** 仍 Mock(不发送 chart 给任何 LLM)。
- 真实范围:四柱/五行/十神/大运/Calendar Evidence = Calculator;事业/爱情/财运等结论 = 后续阶段。

## 11. Validation Results

| 检查 | 结果 |
|---|---|
| npm run lint | ✅ PASS(0/0) |
| npm run typecheck | ✅ PASS(web/method-core/schemas[含 type-tests]/ui) |
| npm run build | ✅ PASS(Next compile + method-core + schemas@0.3.0) |
| node scripts/verify-skeleton.mjs | ✅ 7/7 |
| node scripts/verify-schema-gate.mjs | ✅ 6/6 |
| node scripts/verify-bazi-calculator.mjs | ✅ 18/18(含十神 100 组合全表) |
| node scripts/verify-bazi-golden.mjs | ✅ 130 PASS / 0 FAIL / 1 SKIP(56 VERIFIED 实时独立复核) |
| node scripts/verify-bazi-dayun.mjs | ✅ 14/14(结构/方向/虚岁/性别处理) |
| git diff --check | ✅ 干净 |
| npm test(vitest) | ⚠️ 沙箱 spawn EPERM(已知) |
| 边界探针 | 立春 16:26→癸卯/16:28→甲辰;惊蛰 10:21→丙寅月/10:24→丁卯月;22:59→亥时/23:00→子时(日柱不变)/00:00→换日/01:00→丑时,全部符合 ADR-010 |

## 12. Existing Warnings(继续有效)

1. 标准 next build 静态导出 / dev server 在沙箱受限(compile 模式;dev spawn EPERM)→ API 联调与浏览器验收需正常环境。
2. Vitest 不可用(spawn EPERM)→ tsc + node 验证脚本承担;CI 补 vitest/Playwright。
3. 浏览器视觉验收后补(375/768/1440 + reduced-motion)。
4. 大六壬流派口径 ADR-008 预留,未触碰。

## 13. New Warnings

1. **Dayun Ground Truth Gap**:起运岁数/大运干支的独立数值对拍待补 → Dayun = IMPLEMENTED(非 VERIFIED);report 已分项,不打包成模糊 VERIFIED(§20/§21 合规)。
2. **Convention differences 记录**:solarlunar 按节气日切年/月 vs 本项目按交节时刻切;晚子时流派差异(子初换日派等)——均记录为流派差异,Golden 对拍已排除冲突格。
3. Golden 冲突:**无**(56 VERIFIED 0 FAIL;无实现与来源冲突待调查)。
4. solarlunar 为 dev-only 验证依赖(ISC),不进生产依赖/浏览器 bundle。

## 14. Scope Check

| 禁止项 | 状态 |
|---|---|
| 流年/流月/流日/神煞/胎元/命宫/十二长生/纳音/格局/喜用神 | ✅ 未实现 |
| 真太阳时 | ✅ 未实现(继续拒绝) |
| LLM / RAG / Knowledge / Skill | ✅ 未接入 |
| 其它 Calculator(ziwei/liuyao/qimen/astrology/tarot/liuren) | ✅ 未开发 |
| 修改 Stage 3-A 冻结契约(四柱口径) | ✅ 未发生(回归 17/17 + 74 全 PASS) |
| 修改 Golden Ground Truth 掩盖差异 | ✅ 未发生(0 失败;差异按 convention 记录) |
| 生产依赖新增(除既有 lunar-javascript) | ✅ 未新增(solarlunar 仅 devDependency) |

---

## Checkpoint

```text
stage3b-pass(annotated)
message: Stage 3-B Bazi verification and Dayun extension passed with warnings — ready for Stage 4
```

**完成。停止。不得自动开始 Stage 4(Knowledge/RAG/Skill/LLM)或其它方法。**
