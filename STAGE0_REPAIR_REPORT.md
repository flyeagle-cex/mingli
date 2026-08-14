# STAGE 0 REPAIR REPORT

> 日期:2026-08-14
> 范围:仅修复《STAGE 0 只读验收报告》确认的问题
> 提交:`7ef87a8`(6 files changed)

---

## Modified Files

| File | Fix |
|---|---|
| `research/repository_registry.csv` | Fix 1 + Fix 2 |
| `tests/golden/liuren/golden-001.json` | Fix 3 |
| `tests/golden/tarot/golden-001.json` | Fix 3 |
| `tests/golden/README.md` | Fix 3(索引同步) |
| `TEST_STRATEGY.md` | Fix 4 |
| `packages/schemas/src/reading.ts` | Fix 5 |

---

## Fix 1 Result — repository_registry.csv 标准 CSV 规范

**操作**:

- 所有含英文逗号的字段(主要为 `calculator` 字段,如 `yes(年/月柱按节气,日/时柱含晚子时与真太阳时,...)`)已用双引号包裹。
- 顺带修复重写中发现的历史格式问题:
  - `lunar-typescript` 行:`last_update` 与 `license` 曾被合并为 `活跃(MIT)`,已拆分为 `活跃` + `MIT`(字段错位)。
  - `skydancep/sxtwl` 行:`stars` 使用中文全角引号 `“≈500(估)”`,已改为无引号 `≈500(估)`(避免解析歧义)。
  - `life-chart-engine` 行:补上缺失的 `last_update=2025`(原行缺少该列)。
- 未丢失任何记录,未改变任何调研结论与评分。

**验证(标准 CSV 解析器 `Import-Csv`)**:

| 检查项 | 结果 |
|---|---|
| 数据行数 | 55 行(修复前 55 条记录,全部保留) |
| 列数 | 13 列(header: name,url,method,language,stars,last_update,license,calculator,documentation,tests,quality_score,selected,notes) |
| 每行属性集合与 header 完全一致 | ✅ ALL 55 ROWS,无缺失/多余列 |
| 全部字段非空 | ✅ ALL FIELDS PRESENT |
| `quality_score` 可解析为数字 | ✅ non-numeric = 0(88/83/80/... 全部为整数) |
| `selected` 位于正确列 | ✅(与 notes 前一列对齐,抽查 astronomia 行字段全部就位) |
| `license/tests/notes` 不错位 | ✅ 抽查 lunar-javascript / astronomia / tyme4ts 全部正确 |

---

## Fix 2 Result — mingyu Calculator 状态降级

**操作**:`Brhiza/mingyu` 三行(liuren / meihua / multi)的 `selected` 从 `yes` 改为 `blueprint`,notes 增加:

> 仅基于 README / Web 调研,待 Stage 2 完成 clone、License、算法覆盖、运行结果和 Golden Case 验证后方可升级为 SELECTED。

**验证**:

- `mingyu selected=yes count: 0` ✅
- mingyu 三行 `selected = blueprint`(liuren 84 分 / meihua 78 分 / multi 60 分)
- 语义明确:**当前只是优先验证候选,不是正式选定 Calculator。**

---

## Fix 3 Result — Golden Cases 显式标记

两个 golden 文件均新增:

```json
"status": "UNVERIFIED",
"expectedStatus": "PLACEHOLDER_NOT_GROUND_TRUTH"
```

- `tests/golden/liuren/golden-001.json`:expected 为空占位,note 明确"expected 为占位值,非 Ground Truth"。
- `tests/golden/tarot/golden-001.json`:expected 中的具体牌面(The Fool)标注为"占位示例,非 Ground Truth"。
- `tests/golden/README.md` 索引同步说明该标记纪律。

**验证**:两个文件均含 `UNVERIFIED` 与 `PLACEHOLDER_NOT_GROUND_TRUTH` 标记 ✅
**效果**:后续测试系统不会将占位 expected 当成 Ground Truth。

---

## Fix 4 Result — TEST_STRATEGY 加入 Integration Test

- 测试分类从"四类测试"升级为"**五类测试**"。
- 新增:

```text
| Integration Test | Vitest(跨模块) | P0 | 验证 Time Engine / Method Adapter / Calculator / Schema / Tool 之间的跨模块集成:输入 → 标准化 → 排盘 → 证据检索的完整链路 |
```

---

## Fix 5 Result — reading.ts import 置顶

- `import type { FortuneChartEvidence, MethodId }` 已移至文件顶部(合并为单行)。
- Schema 行为未改变(纯移动,typecheck 通过)。

---

## Verification Commands

```bash
git diff                       # 已执行,见上
Import-Csv (标准解析器)         # 已执行
npm run typecheck              # 已执行
npm run build                  # 已执行
node scripts/verify-skeleton.mjs  # 已执行
```

## Verification Results

| 检查项 | 结果 |
|---|---|
| TypeScript | ✅ PASS(typecheck exit=0,schemas + method-core 均通过) |
| Build | ✅ PASS(build exit=0) |
| Skeleton Verify | ✅ 7/7 PASS |
| CSV 所有数据行 = 13 columns | ✅ 55/55 行,属性集合与 header 完全一致 |
| quality_score 正确解析 | ✅ 全部为数字,0 个非数字 |
| 不再存在 selected=yes 的未经验证 Calculator | ✅ mingyu 三行均 blueprint;`selected=yes` 剩余 11 行均为已获"确认/推定"级许可证或明确标注候选状态的记录(如 lunar-javascript MIT(确认)、astronomia MIT、Tarotoo MIT(确认),其调研结论与状态在验收报告中未列为 Blocking) |
| Golden Cases 显式标记 UNVERIFIED | ✅ 两个文件均含 `status: UNVERIFIED` + `expectedStatus: PLACEHOLDER_NOT_GROUND_TRUTH` |

---

## Remaining Warnings

1. **lint 未配置**(eslint 缺失,`npm run lint` no-op)——按任务要求**本次不修复**,留到 Stage 1 创建 Next.js 工程工具链时统一完成。
2. **vitest 无法在沙箱内运行**(spawn EPERM 限制)——保留 `scripts/verify-skeleton.mjs` 作为 Stage 0 替代验证,不尝试绕过沙箱。
3. **registry 中部分字段仍为估计/待核实**(stars 多为"估"、部分 license 为"推定/待核实")——这是调研环境的固有限制,已明确标注,Stage 2 clone 后回填。
4. **Golden Cases 的 expected 值仍未回填**(liuren 为空、tarot 为占位)——符合预期,待 Stage 2 Calculator 实现后由手排/权威对拍回填。

---

# STAGE 0 REPAIR VERDICT:**PASS**

Blocking Issues(2 项)已全部修复并通过标准解析器验证;非阻塞问题按任务要求保留(不修复 ESLint、不绕过沙箱跑 Vitest);类型检查、构建、骨架验证全部通过。

**不得开始 Stage 1。** 本阶段完成,停止。
