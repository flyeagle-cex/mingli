# ADR-001:MVP 范围冻结

- 状态:已接受(2026-08-14);方法清单口径已部分更新,见 [ADR-007](./ADR-007-bazi-first-vertical-slice.md)
- 关联:PROJECT_SPEC.md §2、ADR-007

> ⚠️ **口径更新(2026-08-14)**:V1 产品开放方法清单以 `apps/web/src/config/methods.ts` 为唯一真源(6 Active + 7 Coming Soon,由 ADR-007 确认)。本 ADR 冻结名单中与 methods.ts 冲突处(bazi 保留;liuren/meihua 为 Coming Soon;ziwei/liuyao/qimen 为 V1 Active)以后者为准。

## 背景

V1 曾规划 6 个方法(八字/紫微/六爻/奇门/占星/塔罗)。V3.0 规划书建议 MVP 只做 5 个方法,先跑通一条完整 Vertical Slice。

## 决策

冻结 MVP 为:

- 东方:八字 `bazi`、大六壬 `liuren`、梅花易数 `meihua`
- 西方:西洋占星 `astrology`、塔罗 `tarot`

紫微、奇门、六爻、Transit、Synastry、Numerology 等进入 Stage 8,UI 上显示"探索中 · Coming Soon"。

## 理由

- 八字:用户认知度最高
- 大六壬:技术特色强(三式之首),且生态不成熟正好自研建立壁垒
- 梅花易数:输入方式灵活,算法相对简单,适合第二/三批
- 占星:西方核心入口
- 塔罗:互动性最强,纯数据+随机,最容易先交付

## 后果

- 每个方法必须独立 Adapter + Skill + Golden Cases。
- 增删方法必须走 ADR 流程更新 METHOD_REGISTRY.md。
