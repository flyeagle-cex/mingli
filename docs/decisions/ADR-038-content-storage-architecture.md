# ADR-038 — Learning Content Storage(文件知识条目,零 CMS)

- 状态:已接受(Accepted)
- 日期:Stage 8-G

## Decision

1. 学习中心内容 = 仓库内 knowledge/<method>/entries 的 Markdown 条目(单一真源,Stage 4-6 已建),不做 CMS/数据库内容表。
2. 服务端索引层(knowledge-index.ts):启动/请求时解析 frontmatter(id/method/topic/title/status/tags)+ Summary/Cautions;draft 不展示、不进 sitemap。
3. 公开页面只渲染 Summary/Cautions/tags —— 不渲染 Rules/Professional(§124:公开教育内容 ≠ 生产 Rule DB;解释 pipeline 继续只消费知识库审核流程)。

## Alternatives

- MDX / 数据库内容表 → 拒绝:为 256 条静态概念页引入构建或存储复杂度,违反 §91/§92。
- 页面手写文案 → 拒绝:失去与审校知识的一致性(§11 来源纪律)。

## Invariants

内容变化不影响 Calculator/Skill/Interpretation 指令权威;概念页 URL 稳定(slug = entries 相对路径小写)。
