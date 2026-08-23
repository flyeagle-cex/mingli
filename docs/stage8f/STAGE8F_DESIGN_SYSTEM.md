# Design System Consolidation(Stage 8-F.2)

## 现状(tokens.css 单一真源,8-F 审计确认)

- 颜色 30 token:paper/ink/ink-soft/mist/mist-deep/seal/jade/jade-deep + western(midnight/star-silver/muted-gold)+ 语义(surface/raised/border/strong/text-*/focus/danger/success)+ 水墨扩展(paper-deep/ink-wash-1..4/seal-deep/gold-soft)。
- 排版:系统字体栈(零网络依赖);scale = display/display-sm/heading/heading-sm/body-lg/body/body-sm/caption/label;标题 font-serif,正文 sans。
- 间距/圆角/阴影/动效:SPACING_SCALE、radius sm→2xl、shadow sm/md/lg/focus-ring、motion fast/base/slow/ambient + ease-ink/star/brush。
- theme-eastern / theme-western 双 variant;prefers-reduced-motion 双重处理(tokens 时长归零 + globals 动画 0.01ms)。

## 8-F 强化动作(Improve Presentation,NOT Change Truth)

1. **消除非 token 硬编码**:
   - AstrologyWheel.tsx:紫色/金色/灰阶硬编码 → var(--color-midnight)/--color-muted-gold/--color-seal/--color-star-silver/--color-surface-raised/--color-text-primary(随 theme variant 自适应);
   - share/[token]/route.ts:灰阶内联色 → 与 tokens.css 同值的品牌色(ink #171717 / mist #6e706c / surface-raised #fbf9f3 / border rgba(23,23,23,.14) / seal #a74436);
   - admin review text-white → text-text-on-accent;login/register/ReadingList text-text-danger(非法类)→ text-danger。
2. **圆角统一**:Button 全档 rounded-lg(原 sm=md 不一致);卡片/panel=rounded-xl;pill(主题/深度/建议追问)=rounded-full;focus ring 一律 [3px] focus token。
3. **表单两轨收敛(风险控制:不动服务端契约)**:方法页裸 input 保持(避免大范围重写核心切片),但统一 focus-visible ring 与 border;新增 TimeZoneSelect(常见时区下拉 + 高级 IANA 输入)。
4. **加载反馈统一**:GenerationSteps(阶段化、无假百分比、reduced-motion 安全、8s 慢请求提示)替换方法页与解读加载的裸 LoadingState。
5. **图标策略保持零依赖 Unicode**(⚠ ◈ ✦ · ← → 命/东/西 单字徽标、行星符号),不引入 icon 库。
6. **动效纪律**:动画仅 ink-drift(背景)/fade-up(Hero)/spin(加载),全部受 reduced-motion 约束;无粒子/光标特效/滚动劫持。

## 设计原则(§13-§16)

- 现代中国水墨 × 现代数字产品:Ink Black / Rice Paper / Mist Gray / Seal Red / Muted Jade;西方 = Midnight Blue / Silver Gray / Muted Gold。
- East/West 同 Brand System:同一 spacing/typography/组件质量;variant 只换 surface/focus/seal/mist 语义映射,不是两个网站。
- 避免:巨大渐变 Hero、玻璃拟态、Bento 堆砌、彩色图标墙、"Unlock your destiny" 模板文案;避免土豪金/龙纹/八卦背景/廉价占卜风。
- 视觉重心 = typography + spacing + composition,不用每卡一张 AI 图。
