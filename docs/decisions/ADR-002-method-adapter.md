# ADR-002:Method Adapter 统一接口

- 状态:已接受(2026-08-14)
- 关联:METHOD_ADAPTER_SPEC.md、ARCHITECTURE.md §4

## 背景

多方法平台需要统一接入契约,避免"所有体系写进一个大组件"。

## 决策

冻结 `MethodAdapter` 接口:

```ts
interface MethodAdapter {
  methodId: string;
  validateInput(input: unknown): ValidationResult;
  normalizeInput(input: unknown): NormalizedInput;
  calculateChart(input: NormalizedInput): Promise<ChartResult>;
  buildEvidence(chart: ChartResult): Promise<EvidenceBundle>;
  buildContext(chart, evidence): Promise<MethodContext>;
}
```

统一引擎输出 `EngineOutput<T>`(`input/normalizedInput/chart/derived/warnings/provenance`)。

## 理由

- 每个方法独立模块,不共享内部算法。
- 新方法只需实现接口即可接入。
- 统一 schema 便于测试、缓存、证据溯源。

## 后果

- `packages/method-core` 承载接口 + Router + 错误类型。
- 所有方法包实现该接口。
- 接口变更必须新增 ADR 并同步更新测试。
