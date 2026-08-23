# Stage 8-G SEO 架构(STAGE8G_SEO_ARCHITECTURE)

> 依据:apps/web/next.config.ts + layout.tsx + sitemap.ts + robots.ts + 各页 alternates(ADR-039)。

## 1. URL 原则

- 分层稳定:/method/<slug>(工具)/ /learn/<method>/<entry-slug>(学习)/ /learn/glossary(术语表)。
- slug 小写、稳定、人类可读;?reading=<id> 为客户端状态参数,不产生索引变体、不生成 canonical 差异。

## 2. 路由清单与索引状态

| 路由 | 类型 | 索引 |
|---|---|---|
| / /east /west /about | 公开 | index(白名单) |
| /learn /learn/<m> /learn/<m>/<s> /learn/glossary | 学习中心 | index(白名单 learn/.+) |
| /method/<slug>(5 production) | 工具 | index(白名单 method/[^/]+) |
| /privacy /terms | 法律 | index(白名单) |
| /account* /admin* /login /register | 私有 | noindex(默认 blanket) |
| /pricing | 冻结目录 | noindex(meta robots + 不在白名单 + robots disallow) |
| /share/<token> | 分享 | noindex,nofollow(route meta + 头) |
| /api/* | API | noindex(默认 + robots disallow) |
| /method/<coming-soon slug> | 占位 | 不入 sitemap;路由层真 404 或占位 |

## 3. canonical 策略

- metadataBase = new URL(APP_URL ?? 'http://localhost:3199')(layout.tsx)。
- 每公开页显式 alternates.canonical(如 home='/', east='/east', learn='/learn',
  learn/[method]='/learn/<m>', learn/[method]/[entry]='/learn/<m>/<s>', method='/method/<slug>',
  privacy='/privacy', terms='/terms')。
- 根 layout title.template = '%s | fate-platform';OG 默认在 layout。
- 注意:sitemap/robots 的 BASE = SITE_URL ?? APP_URL ?? localhost,而 metadataBase 仅 APP_URL ?? localhost ——
  生产二者最终一致(都指向 APP_URL),但变量优先级不同,已记录为轻微差异。

## 4. sitemap 内容(sitemap.ts)

- 静态:/ /east /west /learn /learn/glossary /about。
- 方法页:PRODUCTION_METHODS 5 个 /method/<slug>。
- 学习 hub:LEARN_METHODS 5 个 /learn/<m>。
- 概念页:listKnowledgeEntries() 全部 /learn/<m>/<slug>(256)。
- 不含:/account /admin /api /share /pricing /login /register /coming-soon 方法页。

## 5. robots 内容(robots.ts)

- allow '/';disallow ['/account/','/admin','/login','/register','/api/','/share/','/pricing']。
- sitemap = BASE + '/sitemap.xml'。

## 6. X-Robots-Tag 头策略(next.config.ts headers)

- 全站 blanket:'/(.*)' → X-Robots-Tag: noindex。
- 白名单:/(east|west|about|learn|learn/.+|method/[^/]+|privacy|terms) → index。
- 首页单独:'/' → index(避免 path 匹配歧义)。
- 结果:公开页最终 index,私有页默认 noindex;头层双保险(robots ≠ security)。

## 7. 重复内容缓解

- /method/<slug> 与 /learn/<m>/<s> 意图不同(工具 vs 概念解释),数据源不同,不互为镜像。
- tagline(卡片)/description(方法页)为不同粒度字段,非复制。
- coming-soon 方法页不入 sitemap、无真实排盘,不与 production 页重复。

## 8. query 参数

- ?reading=<id>:仅客户端状态(账户历史重开/方法页首屏),不入 sitemap、不影响 canonical、
  不被索引(无 ?reading= 链接进入 sitemap/内部链接)。
