# ADR-034 — Stage 8-F Design System Consolidation & Presentation Components

- 状态:已接受(Accepted)
- 日期:Stage 8-F

## Decision

1. 设计 token 保持 tokens.css 单一真源(30 颜色 + 排版/间距/圆角/动效),8-F 不引入任何设计系统/UI/animation 依赖(package.json 零改动)。
2. 全站硬编码色收敛到 token:SVG 盘面(AstrologyWheel)用 CSS 变量 var(--color-*) 随 theme-eastern/western 自适应;route-handler 分享页用与 token 同值的字面色(route.ts 无 JSX);非法类(text-text-danger / text-white)改为合法 token 类。
3. 新增展示层组件(纯 presentation,零业务语义):GenerationSteps(阶段化加载,无假百分比)、EvidencePanel(Fact/Evidence/Interpretation 三层可区分,人类可读依据)、SuggestedQuestions(追问模板,点击只填充不发送)、TimeZoneSelect(常见时区下拉 + 高级 IANA)。全部组件不触发任何计算/AI 调用。
4. 圆角/动效纪律:Button 全档 rounded-lg;pill=rounded-full;panel=rounded-xl;动画仅 ink-drift/fade-up/spin,受 prefers-reduced-motion 约束。

## Context / Alternatives

- 引入新 UI 库 → 拒绝(§142 依赖纪律;现有 tokens 足够)。
- 为塔罗/方法卡引入图片资产 → 拒绝(§144/§145:typography+spacing+composition 优先,零位图)。

## Economic / Truth Invariants

组件层不触碰 Calculator/Knowledge/Skill/Economy/Payment;5 方法页升级仅改展示与交互状态(interpLoading/模式选择),API 契约与计量语义不变(verify 08e 实测 usage 计数精确)。
