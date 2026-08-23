# Stage 8-G 每页 Metadata 覆盖(STAGE8G_METADATA)

> 依据:逐页 page.tsx 的 export metadata / generateMetadata + 根 layout.tsx。字段:title/description/robots/alternates/og。

## 1. 标题公式与质量规则

- 根 layout:title.default='fate-platform — 东方观命 · 西方观星',template='%s | fate-platform'。
- §37 标题质量:无「最准算命/免费算命/AI算命/命定/天机不可泄露/百分百准确/改命」类违禁词
  (verify-stage8g 08 全仓扫描 0 命中)。标题为产品中性表述,不承诺确定性命运判断。

## 2. 逐页覆盖表(公开页)

| 路由 | title | description | robots | alternates.canonical | og |
|---|---|---|---|---|---|
| / | 东方观命 · 西方观星 | ✓ | —(头层 index) | / | 继承 layout OG |
| /east | 东方 · 术数 | ✓ | — | /east | 继承 |
| /west | 西方 · 星辰 | ✓ | — | /west | 继承 |
| /about | 关于 | ✓ | — | /about | 继承 |
| /learn | 文化 · 学习中心 | ✓ | — | /learn | 继承 |
| /learn/glossary | 术语表 | ✓ | — | /learn/glossary | 继承 |
| /learn/[method] | {label}学习 · 术语与结构 | ✓(动态) | — | /learn/<m> | 继承 |
| /learn/[method]/[entry] | {title}｜{label}学习 | ✓(summary 150) | — | /learn/<m>/<s> | 继承 |
| /method/[slug] | 八字·四柱 / {name}—探索 | ✓(method.description) | — | /method/<slug> | 继承 |
| /privacy | 隐私说明 | ✓ | — | /privacy | 继承 |
| /terms | 使用条款 | ✓ | — | /terms | 继承 |

## 3. 私有/冻结页覆盖表

| 路由 | title | description | robots(meta) | 备注 |
|---|---|---|---|---|
| /account /account/history | ✓ | — | index:false,follow:false | 头层 noindex 兜底 |
| /account/usage /account/billing | ✗(仅 robots) | ✗ | index:false | 无 title/desc |
| /admin | ✗(仅 robots) | ✗ | index:false | 无 title/desc |
| /pricing | ✗(仅 robots) | ✗ | index:false,follow:false | 冻结目录 |
| /login /register | ✗ | ✗ | ✗ | 'use client',靠 robots.txt + 头层 noindex |
| /dev/design-system | ✓ | ✓ | index:false | 开发页 |

## 4. OG 默认与缺口

- layout openGraph:title/description/type=website/siteName/locale=zh_CN。
- 无 og:image(public/ 仅 icon.svg;1200×630 PNG 延迟,文档化)。
- 无 twitter card。
- 方法页 OG title 继承(verify 07c 实测 /method/bazi 有 og:title)。

## 5. 结构化数据(JSON-LD)

- WebSite JSON-LD(根 layout 注入,安全 JSON.stringify,无用户数据):name/alternateName/description/inLanguage=zh-CN。
- BreadcrumbList:DEFERRED(未实现,不假做)。
- FAQPage 规则:仅在存在真实 FAQ 时才可加;当前无 FAQ 内容 → 不加 FAQPage schema。
- 无 Review/Product 等假 schema。
