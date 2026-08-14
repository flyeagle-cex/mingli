# ADR-010:八字日界与晚子时流派口径冻结

- 状态:已接受(2026-08-14,Stage 3-B)
- 关联:ADR-009(Calculator 契约)、STAGE3_A_REPORT.md §Calendar Convention、packages/method-core/src/bazi/calculator.ts
- 注意:ADR-008 已预留(大六壬流派口径),本 ADR 使用 ADR-010。

---

## 背景

Stage 3-A 接入 lunar-javascript@1.7.7 后,其八字日界/晚子时行为已被源码+运行时实证(见 STAGE3_A_REPORT §8),但项目层面**未正式冻结**流派口径。不同万年历/排盘对日界与晚子时存在流派差异,不冻结会导致 Golden Cases 口径漂移、用户困惑与跨库对拍误判。

## 决策(V1 单一口径,冻结)

| 项 | 冻结口径(与 lunar-javascript sect=2 默认一致,不 patch 第三方库) |
|---|---|
| 日柱换日点 | **00:00(子正换日)** |
| 子时范围 | **23:00–00:59**(跨两日) |
| 23:00–23:59 日柱归属 | **当天**(晚子时日柱不换日) |
| 时柱天干 | **五鼠遁**;晚子时(23:00–23:59)按**次日日干**起算(库内部 dayGanIndexExact 行为) |
| 年界 | **立春交节时刻**(非春节、非公历元旦;ADR-009 已定) |
| 月柱 | **12 节交节时刻**切月(ADR-009 已定) |
| V1 流派切换 | **不提供**(单一口径;差异在文档/UI 透明记录) |

## 与其它实现的口径差异(convention difference,非 bug)

- **solarlunar@3.1.0**(独立验证库):年/月按**节气日期(整天)**切换;本项目按**交节时刻**切换。节当日交节前,二者年/月可能不同 → Golden 对拍中该格不纳入双源验证(已实现),记录为流派差异。
- 部分排盘采用"晚子时日柱算次日"(子初换日)或"晚子时时干按当日日干" → 与本口径不同,属流派差异,不视为错误。

## 规则定义(供 Calculator/Evidence 引用)

```text
时辰:23:00–00:59 = 子时;01:00–02:59 = 丑时;…;21:00–22:59 = 亥时(每两小时一时辰)
时柱:时支由时辰决定;时干 = 五鼠遁(dayGanIndex % 5 * 2 + timeZhiIndex) % 10
晚子时(23:00–23:59):日柱 = 当天;时干所用日干 = 次日日干
```

## 后果

- Golden Cases(四柱)一律按本口径验证(Stage 3-B verified.json 已按此实现)。
- Calculator 输出 calendar.dayStartRule = 'zizheng';晚子时输入附带 bazi_late_zi_convention warning。
- 未来如因学术/产品需求调整流派,须新 ADR 并重新对拍 Golden。
- 不得私自修改 lunar-javascript 行为(保持 sect=2 默认)。
