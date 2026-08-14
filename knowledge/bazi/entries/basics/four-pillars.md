---
id: bazi.basics.four-pillars
method: bazi
topic: basics
title: 四柱(年/月/日/时)
status: verified
tags: [基础, 四柱]
sources: [source-adr-009, source-adr-010, source-lunar-javascript]
---

## Summary
四柱指年柱、月柱、日柱、时柱。年柱以立春为界,月柱以节气为界,日柱以午夜(00:00)为界,时柱按出生时辰确定。

## Professional
本项目口径(ADR-009/010):年柱以立春交节时刻换年;月柱以 12 节(立春/惊蛰/清明/立夏/芒种/小暑/立秋/白露/寒露/立冬/大雪/小寒)交节时刻切月;日柱于 00:00(子正)换日;时柱按五鼠遁。

## Rules
- 年柱:立春换年
- 月柱:节气(节)切月
- 日柱:00:00 换日
- 时柱:23:00–00:59 为子时,时干按五鼠遁

## Cautions
- 时间边界口径已冻结(ADR-010),不同流派存在差异。
