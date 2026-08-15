# DOMAIN CAPABILITY MATRIX(Stage 6-0 V2 新增)

> 更新:2026-08-15(Stage 6-0 V2)。
> 语义:methodId.domainId 为域身份(ADR-012/§15);不同 Method 同名 Domain 不共用算法(§14/§67)。

## 当前已注册 Domain

| Domain Key | Method | Domain | Features | Knowledge | Planner | Chat | Guards | 状态 |
| ---------- | ------ | ------ | -------- | --------- | ------- | ---- | ------ | ---- |
| bazi.relationship | bazi | relationship | yes | yes | yes | yes | yes | 生产(Stage 5-C + Hotfix)|
| probe.topic-x | probe | topic-x | yes(test)| no | yes(test)| yes(test)| no | test-only(§53)|

## 平台 Domain Runtime 能力(所有 Domain 复用,ADR-012)

| 能力 | 描述 |
| ---- | ---- |
| Domain Registry | registerDomain / getDomain / getDomainByKey / listDomains |
| Contextual Intent | resolveDomainIntent(message + history + activeDomain,§18-19)|
| Lazy Enrichment | ensureDomainOnSession(同一 canonical session,§20/§23)|
| Chat Dispatch | dispatchDomainChat(contextual intent → resolve → ensure → dispatch,§46-47)|
| Feature Ref 验证 | featureRefs 白名单(§37)|
| Domain Guards | Shared → Method → Domain → Citation/Feature(§34-35)|
| Knowledge Topics | preferTopics(§29)|
| Skill 标识 | skillId = 'method/purpose'(§32)|

## Domain-specific 能力(不共用算法,§67)

| 能力 | bazi.relationship | astrology.relationship(未来,不实现)|
| ---- | ---------------- | ---------------- |
| Feature Extractor | dayBranch/十神/relations/liunian/dayun(§25)| Venus/Mars/7th house/aspects(未来)|
| Timing | liunian 流年窗口 | transits(未来)|
| Knowledge | bazi relationship 知识(7 条)| 未来 |
| Skill | bazi/relationship-reading | 未来 |
| Guards | 地点/对象特征/婚期/藏干 | 未来 |

## Knowledge 隔离(§31/§91)

- bazi.relationship 只加载 bazi relationship 主题(preferTopics=['relationship'],受控 ≤12 条);
- 不加载任何未来 astrology.* 条目;
- probe.topic-x 使用空 context(不注入 bazi 知识)。
