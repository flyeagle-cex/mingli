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
| golden-001 | (模板,输入待回填) | 结构模板冻结(Schema Review Gate);**GAP:0 例已核验** — Stage 3 与万年历对拍 ≥50 例后回填 expected |

## meihua(梅花)

| id | 起卦方式 | 状态 |
|---|---|---|
| (待建) | — | Stage 6 与《梅花易数》示例对拍 |

## astrology(占星)

| id | 出生时间 | 状态 |
|---|---|---|
| (待建) | — | Stage 6 与权威星历对拍 |