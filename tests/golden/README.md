# Golden Cases 索引

> Golden Cases 格式与纪律见 TEST_STRATEGY.md。
> 结构已冻结;**所有未经验证的用例必须标记 `status: UNVERIFIED`,expected 为占位值时必须标记 `expectedStatus: PLACEHOLDER_NOT_GROUND_TRUTH`**,防止测试系统将占位值当成 Ground Truth。
> expected 值由手排/权威工具对拍后回填,**禁止用 LLM 生成的值作为基准**。

## tarot(塔罗)

| id | 牌阵 | seed | 状态 |
|---|---|---|---|
| golden-001 | single-card | fate-test-001 | 结构冻结,待引擎回填 |

## liuren(大六壬)

| id | 时间 | 状态 |
|---|---|---|
| golden-001 | 2026-08-14 16:00 Asia/Shanghai | 结构冻结,待 Stage 2 手排回填 |

## bazi(八字)

| id | 日期 | 状态 |
|---|---|---|
| golden-001 | (模板,输入待回填) | 结构模板(UNVERIFIED / PLACEHOLDER);runner SKIP |
| regression.json | 74 例(普通20/节气边界24/年界5/子时10/闰年特殊5/时区10) | **REGRESSION(自一致性,非 Ground Truth)** — 确定性/回归/契约校验,不计入 VERIFIED |
| verified.json | **56 例 VERIFIED**(NORMAL 15 / LICHUN 7 / JIEQI 12 / MIDNIGHT 8 / YEAR 5 / LEAP 4 / SHICHEN 5) | **独立交叉验证**:solarlunar@3.1.0(独立历法库)+ 儒略日日柱公式 + 五鼠遁时柱规则;每例记录 source(name/type/reference/checkedAt/notes) |

> Stage 3-B 状态:**Four Pillars = VERIFIED(56 例独立对拍,0 失败)**;Dayun = IMPLEMENTED(结构验证,独立数值对拍待补)。
> runner:`node scripts/verify-bazi-golden.mjs`(VERIFIED 实时独立复核;UNVERIFIED SKIP)。
> 合法 Ground Truth 来源:权威万年历 / 已确认历法工具 / **两个或以上独立 Calculator 一致结果** / 人工核验公开资料。禁止 LLM 生成值作为 expected(TEST_STRATEGY §6)。

## meihua(梅花)

| id | 起卦方式 | 状态 |
|---|---|---|
| (待建) | — | Stage 6 与《梅花易数》示例对拍 |

## astrology(占星)

| id | 出生时间 | 状态 |
|---|---|---|
| (待建) | — | Stage 6 与权威星历对拍 |