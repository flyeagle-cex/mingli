# CR-001:MethodId 需扩展以覆盖 V1 产品方法(ziwei / liuyao / qimen)

- 状态:**APPROVED(2026-08-14,Schema Review Gate)**
- 状态说明:本 CR 已在 Schema Review Gate 正式解决并关闭;历史 OPEN 状态仅作记录保留。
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
---

## Resolution(2026-08-14 · Schema Review Gate)

### 决策

**APPROVED。** 核心 Schema `MethodId` 扩展以覆盖全部 V1 Product Active(ziwei / liuyao / qimen),同时保留历史成员(liuren / meihua)。Schema 表达力与产品开放状态解耦(见 ADR-009)。

### 变更清单

| 文件 | 变更 |
|---|---|
| `packages/schemas/src/fortune-chart.ts` | `MethodId` 扩展至 8 个成员(bazi/ziwei/liuyao/qimen/astrology/tarot/liuren/meihua);新增 `SCHEMA_METHOD_IDS` 运行时全集;`FortuneChartInput` 新增 `useTrueSolarTime?` |
| `packages/schemas/package.json` | 版本 0.1.0 → 0.2.0 |
| `packages/schemas/type-tests/` + `tsconfig.type-tests.json` | 编译期类型测试(MethodId 覆盖 / liuren 保留 / BaziChartData 契约) |
| `apps/web/src/config/methods.ts` | `schemaSupported` 语义澄清 = Schema 表达力(非 Calculator 能力);ziwei/liuyao/qimen → `true`;方法数组改 `as const satisfies readonly ProductMethod[]` |
| `METHOD_REGISTRY.md` | 方法注册表注明 MethodId 已覆盖 V1 Active |
| `METHOD_ADAPTER_SPEC.md` | §2 `MethodId` 联合类型同步扩展 |

### 兼容性验证

- 纯增量扩展,无成员删除;`liuren`/`meihua` 仍为合法 `MethodId`。
- `method-core` MethodAdapter 接口、Mock Adapter、`METHOD_REGISTRY` 现有引用均不受破坏。
- 全量验证:lint / typecheck / build / verify-skeleton / verify-schema-gate 全部 PASS(见 SCHEMA_REVIEW_GATE_REPORT.md)。

### 遗留(非阻塞)

- Coming Soon 方法(xiaoliuren / taiyi / qizheng / lenormand / numerology)不在 Schema `MethodId` 中 — 它们不是 V1 Active,无需 Schema 表达力;如未来进入 Active,需新 CR 扩展。
