# ADR-039 — SEO URL & Indexing Architecture

- 状态:已接受(Accepted)
- 日期:Stage 8-G

## Decision

1. URL 分层:工具页 /method/<slug>;学习页 /learn/<method>/<entry-slug>;术语表 /learn/glossary;slug 稳定、小写、人类可读。
2. canonical:metadataBase = APP_URL(回退 localhost)+ 每公开页显式 alternates.canonical;query 参数(?reading=)仅客户端状态,不产生索引变体。
3. 索引策略:默认 noindex(X-Robots-Tag 全站)+ 显式 index 白名单(/,/east,/west,/about,/learn*,/method/*,/privacy,/terms);/account /admin /api /share /pricing 永不索引;robots.txt 双保险(robots ≠ security)。
4. sitemap 只含公开可索引页(含 256 概念页);coming-soon 方法页与冻结目录页不入 sitemap。

## Alternatives

- 全站默认 index + 逐个 noindex → 拒绝:私有页面漏标风险高;默认拒绝更安全(§31/§32/§85)。
