# Schema Change Requests

> 纪律:Stage 0 冻结的 `packages/schemas` 是唯一 Schema 真源。如果 UI 开发发现现有 Schema 阻塞,不自行重构,在此记录 Change Request(含 Problem / Evidence / Proposed Change / Compatibility Impact),然后继续能完成的部分。

## 当前状态(Stage 1-A)

**无阻塞。** Stage 1-A 的 Mock 数据(liuren mock chart / reading / conversation)直接遵循冻结的 `FortuneChart<T>` / `Reading<T>` / `ChatMessage` 契约,`tsc --noEmit` 全量通过,未发明第二套 UI-only Schema,无需 Schema 变更。

## 已登记请求

| ID | 状态 | 摘要 |
|---|---|---|
| (无) | — | — |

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
