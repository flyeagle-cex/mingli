# Schema Change Requests

> 纪律:Stage 0 冻结的 `packages/schemas` 是唯一 Schema 真源。如果 UI 开发发现现有 Schema 阻塞,不自行重构,在此记录 Change Request(含 Problem / Evidence / Proposed Change / Compatibility Impact),然后继续能完成的部分。

## 当前状态(Schema Review Gate · 2026-08-14)

Schema Review Gate 已处理并关闭 CR-001:核心 Schema `MethodId` 扩展至 8 个成员,覆盖全部 V1 Active;历史成员(liuren/meihua)保留。`schemaSupported` 语义澄清为"Schema 表达力",不再作为产品层临时兼容方案。

## 已登记请求

| ID | 状态 | 摘要 |
|---|---|---|
| CR-001 | **APPROVED(2026-08-14)** | `MethodId` 需扩展以覆盖 V1 产品方法 ziwei / liuyao / qimen — 已解决,见 [CR-001-methodid-extension.md](./CR-001-methodid-extension.md) |

后续阶段若产生请求,按以下模板登记:

```markdown
# CR-XXX:标题

## Problem
(现有 Schema 如何阻塞 UI)

## Evidence
(文件/行号/错误信息)

## Proposed Change
(建议的 Schema 修改)

## Compatibility Impact
(对已实现 Adapter / Mock / 其他包的影响)
```