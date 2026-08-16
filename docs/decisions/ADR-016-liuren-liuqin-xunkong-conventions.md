# ADR-016 — Liuren Liuqin & Xunkong Deterministic Conventions(Stage 6-K)

Status:accepted
Date:2026-08-16

## Context

Stage 6-K 将大六壬升级为专题深度解读(学业/事业/财运/感情),需要:
1. 三传/四课的六亲(官鬼/父母/兄弟/妻财/子孙)作为 deterministic Feature,供 Topic Interpretation 引用;
2. 旬空(空亡)作为 deterministic Feature,判断初/中/末传是否落空。

最高原则:LLM 不负责创造命理事实 —— 六亲与旬空必须由 Feature 层程序化计算,LLM 只能引用。

## Decision

### 六亲(§26-28)
- 口径:相对日干五行(元素层,不分阴阳 —— 课传六亲主流口径):
  - 同我 → 兄弟;我生 → 子孙;生我 → 父母;我克 → 妻财;克我 → 官鬼;
- 由 relationOfFiveElements(日干五行, 目标五行) 唯一推导(liuqinOfElementPair);
- 适用对象:三传(初/中/末)、四课上神;
- 大六壬六亲 不等于 八字十神:不分阴阳、不按天干十神表,不直接复用 Bazi 显示逻辑(§27);
- Status:IMPLEMENTED(convention 冻结;回归用例:辛酉日 初传午火(克金=官鬼)、中传辰土(生金=父母)、末传寅木(金克木=妻财))。

### 旬空(§31)
- 算法(冻结):
  - 旬首支序 = (日支序 − 日干序 + 12) mod 12;
  - 空亡 = (旬首 + 10) mod 12 与 (旬首 + 11) mod 12;
- 已知用例:甲子旬空戌亥;甲寅旬(辛酉日)空子丑;甲午旬空辰巳;
- Status:IMPLEMENTED(标准旬空口径)。

## Consequences

- Feature 层新增 liuqin(日干五行 + 三传/四课六亲)与 xunkong(旬首/空亡支/三传落空)与 transmissionGenerals(三传天将),featureIds 白名单 +3;
- Guard 新增 LIUQIN_CONFLICT / TRANSMISSION_GENERAL_CONFLICT(fail closed);
- 具体应期(什么时候/哪年哪月)仍 UNSUPPORTED(Timing Engine 未实现),Capability Boundary 拦截;
- 神煞/流年仍 UNSUPPORTED。
