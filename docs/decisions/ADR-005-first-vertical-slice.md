# ADR-005:第一个垂直切片方法选择

- 状态:**已被 ADR-007 取代(2026-08-14)**
- 关联:PROJECT_SPEC.md §9、METHOD_REGISTRY.md
- 取代者:[ADR-007-bazi-first-vertical-slice.md](./ADR-007-bazi-first-vertical-slice.md)

> ⚠️ **历史决策。** 本 ADR 的 Stage 编号体系与 liuren-first 排序已被 ADR-007 正式 supersede,仅作历史记录保留,不再作为执行依据。

## 背景

V3.0 规划书 §84:不要第一步把所有页面做完,先跑通一条完整 Vertical Slice(首页→东方→方法→输入→Calculator→Chart→Skill→Evidence→AI→追问),再复制模式到其他方法。

## 决策

第一个垂直切片方法定为 **大六壬 `liuren`**(Stage 2 完成 Calculator,Stage 3 完成 Skill 链路)。

## 理由

- 大六壬生态不成熟(无成熟开源排盘库),自研 Calculator 正是本项目技术壁垒所在,先啃硬骨头。
- 八字有 lunar-javascript 可直接集成,风险低、放第二批更稳。
- 大六壬是"问题驱动型"流程,与占星/塔罗的"出生信息型"流程形成互补,先打通问题型有利于验证 Method Router 与 Skill 架构。

## 后果

- Stage 2 优先实现 `methods/liuren` Calculator(天地盘/四课/三传),Golden Cases 先 20 例、扩到 100。
- Stage 3 为 liuren 建立第一套 Skill + Calculator Tool + Evidence Tool。
- 若 liuren 算法研究受阻(如月将/贵人规则歧义),回退方案:先做八字(风险低),liuren 延后。
