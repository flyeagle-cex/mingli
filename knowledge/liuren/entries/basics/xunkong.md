---
id: liuren.basics.xunkong
method: liuren
topic: topics
title: 旬空
status: verified
tags: [专题]
sources: [source-liuren-calculator, source-liuren-classics-concepts]
---

## Summary
旬空:每旬十天干配十二地支,余下两支为空亡;旬首=(日支序−日干序) mod 12,空亡=旬首+10/11(ADR-016)。

## Professional
传统框架中,落空之支常有力量减弱、未落实、延后的象征;初/中/末传是否落空由 Feature 层确定性计算。

## Rules
- 旬空由 xunkongOfDay 程序化计算
- 只引用 Feature 的 xunkong(旬首/空亡支/三传落空)
- 落空的象征解读属解释层

## Cautions
旬空不等于事情必然不成;不用于时间预测。
