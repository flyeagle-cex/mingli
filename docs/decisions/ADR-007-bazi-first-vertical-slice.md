# ADR-007:执行路线重排 — 权威路线为 Stage 1-A/B/C 后产品路线,首个真实 Calculator 定为 bazi

- 状态:已接受(2026-08-14)
- 取代:ADR-005-first-vertical-slice.md(正式 supersede)
- 关联:PROJECT_SPEC.md §2、ADR-001、METHOD_REGISTRY.md、apps/web/src/config/methods.ts、docs/change-requests/CR-001

## 背景

Stage 1-A/B/C 依次完成前端地基、产品信息架构、八字完整 UX Prototype,形成并验证了一条可执行的「UI 原型先行」产品路线(口径见 PROJECT_STATE.md、STAGE1_A/B/C_REPORT.md)。

与此相对,ADR-005(Stage 0 冻结)把「Stage 2」定义为大六壬 Calculator,并把第一个垂直切片定为 `liuren`。该编号体系与 Stage 1-A/B/C 之后的实际阶段序列脱节(现行「Stage 2」= 水墨视觉强化);liuren-first 排序也与已形成的 V1 产品配置(liuren 保持 Coming Soon)不一致。

## 决策

1. **权威执行路线**:以 Stage 1-A/B/C 完成后形成的产品路线为唯一权威执行路线。阶段序列、范围与验收均以 PROJECT_STATE.md 及各阶段报告为准。
2. **ADR-005 正式 supersede**:其「Stage 2 = liuren Calculator」的阶段编号体系与「liuren-first」排序视为历史决策,不再作为执行依据。
3. **V1 产品方法范围**:以 `apps/web/src/config/methods.ts` 为唯一真源(6 Active + 7 Coming Soon)。`liuren` 在 V1 保持 **Coming Soon(探索中)**,不进入 Active。
4. **首个真实 Calculator = bazi**:Stage 3 实现第一个真实排盘 Calculator,定为 `bazi`(基于 lunar-javascript),而非 ADR-005 原定的 `liuren`。

## 理由

- 八字生态成熟(lunar-javascript 可直接集成),风险低,可作为首个垂直切片最快打通「真实 Calculator → Chart → 解释链路」。
- 大六壬生态不成熟(自研成本高),且月将/贵人规则存在流派歧义,延后更稳。
- UI 原型阶段已验证产品路线;继续 UI 先行、引擎随后按 bazi → liuren 顺序补齐,与现行阶段计划一致。

## 后果

- ADR-005 标记为「已被 ADR-007 取代」,仅作历史记录保留。
- 现行阶段路线:Stage 2 = 水墨视觉强化(UI,全局);Stage 3 = `bazi` 真实 Calculator(首个垂直切片)+ Skill 链路;liuren 引擎其后。
- V1 产品方法清单以 `methods.ts` 为准;与 ADR-001 冻结名单冲突处(如 ziwei/liuyao/qimen 为 V1 Active,liuren/meihua 为 Coming Soon)以本 ADR 与 methods.ts 为准。
- Golden Cases 优先级:先 bazi(≥50 例,与万年历对拍)后 liuren(初稿 20 例)。
- 大六壬月将/贵人流派口径冻结改为后续 ADR 处理;原计划编号 ADR-007 已被本 ADR 占用,重编号为 **ADR-008**。
- PROJECT_STATE.md 中「大六壬算法流派口径冻结(ADR-007)」条目同步重编号为 ADR-008。
