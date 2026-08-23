# ADR-037 — Admin Information Architecture(轻量分区导航)

- 状态:已接受(Accepted)
- 日期:Stage 8-F

## Decision

1. /admin 保持单页 + 顶部分区快速导航(支付概览/支付运营/商业概览/最近解读/反馈/错误,锚点 + aria-label nav);不引入侧栏框架/布局库(§142)。
2. 支付人工审核保持独立页(/admin/payments/review 与详情页),与 8-E 安全动作契约一致。
3. 支付状态区永久显示 TEST MODE / 冻结标注,防误操作(§95)。

## Alternatives

- 完整后台侧栏 + 多页拆分 → 拒绝:8-F 目标是 IA 清晰而非后台重写;多页拆分留给后续运营后台阶段。
