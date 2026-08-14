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

> Stage 3-A 状态:**Verified = 0**(外部独立对拍待完成)。runner:`node scripts/verify-bazi-golden.mjs`。
> 合法 Ground Truth 来源:权威万年历对拍 / 已确认历法工具 / 人工核验公开资料 / 多独立算法一致。禁止 LLM 生成值作为 expected(TEST_STRATEGY §6)。

## meihua(梅花)

| id | 起卦方式 | 状态 |
|---|---|---|
| (待建) | — | Stage 6 与《梅花易数》示例对拍 |

## astrology(占星)

| id | 出生时间 | 状态 |
|---|---|---|
| (待建) | — | Stage 6 与权威星历对拍 |