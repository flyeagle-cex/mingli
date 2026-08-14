# CR-001:MethodId 需扩展以覆盖 V1 产品方法(ziwei / liuyao / qimen)

- 状态:OPEN(不阻塞 Stage 1-B;Stage 3 引擎接入前必须解决)
- 提出阶段:Stage 1-B(2026-08-14)

## Problem

Stage 1-B 建立 Product Method Configuration,确认 V1 产品开放 6 个方法:

```text
bazi / ziwei / liuyao / qimen / astrology / tarot
```

但 Stage 0 冻结的 `@fate-platform/schemas` 中 `MethodId` 只包含 5 个:

```ts
export type MethodId = 'bazi' | 'liuren' | 'meihua' | 'astrology' | 'tarot';
```

`ziwei`、`liuyao`、`qimen` 不在其中。产品方法范围(6 个)与 Schema 方法范围(5 个)不一致。

## Evidence

- `packages/schemas/src/fortune-chart.ts` L6–11:`MethodId` 冻结为 5 个。
- `apps/web/src/config/methods.ts`:产品配置中 `ziwei/liuyao/qimen` 的 `schemaSupported: false`(见 Stage 1-B)。

## Proposed Change

扩展 `MethodId` 以覆盖全部 V1 产品方法:

```ts
export type MethodId =
  | 'bazi'
  | 'ziwei'
  | 'liuyao'
  | 'qimen'
  | 'astrology'
  | 'tarot'
  | 'liuren'
  | 'meihua';
```

(MVP 已冻结的 liuren/meihua 保留;新增 ziwei/liuyao/qimen。)

## Compatibility Impact

- 影响:`MethodId` 为联合类型,扩展是**纯增量**,不删除任何现有成员。
- `method-core` 的 MethodAdapter 接口、`METHOD_REGISTRY.md`、Golden Cases 均不受破坏(它们只引用已有成员)。
- 需同步更新:`METHOD_REGISTRY.md`(增加 ziwei/liuyao/qimen 到方法注册表)、`packages/schemas` 版本号。
- 前置条件:Stage 2/3 确认这些方法的 Calculator/Schema 结构后再执行,避免提前冻结未验证结构。

## 建议执行时机

Stage 3(引擎接入)前完成,或与 Stage 0 Schema 变更流程一起评审。Stage 1-B 不阻塞(产品配置已用 `schemaSupported` 标注差异)。
