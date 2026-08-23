# ADR-040 — Bilingual Indexing Strategy(zh 单语正式,en DEFERRED)

- 状态:已接受(Accepted)
- 日期:Stage 8-G

## Decision

1. 正式内容语言 = 简体中文(html lang=zh-CN,metadata locale zh_CN);全站 metadata/导航/CTA 中文一致(8-F/8-G 审计)。
2. 暂不建立 en locale 路由与 hreflang:当前无稳定英文 URL 结构 → 不假实现(§45 DEFERRED)。
3. 英文仅在术语本身需要时出现(如 ASC/Major Arcana 概念名),不作为页面语言切换。
4. 未来如做英文版:需先建立 locale 路由与翻译流程,再补 hreflang(不自动)。

## Invariants

canonical 不跨语言指向;中文页 canonical 指向自身。
