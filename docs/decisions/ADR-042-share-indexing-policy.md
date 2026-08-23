# ADR-042 — Public Share Indexing Policy(NOINDEX)

- 状态:已接受(Accepted)
- 日期:Stage 8-G

## Decision

1. /share/<token> 默认 noindex + nofollow(meta + X-Robots-Tag + robots.txt disallow):用户私有解读不成为搜索内容(§32/§104)。
2. 分享页内容 = 摘要 + 解释快照(无邮箱/无出生原始输入/无 userId);SEO 价值让位于隐私。
3. 未来如要公开可索引的示范解读:另行建立 curated public readings 概念(需用户授权与内容审核),不自动放开现有 share。

## Invariants

分享隐私契约不变(8-G verify 10b/12:无邮箱泄漏、HTML 转义)。
