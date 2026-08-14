# ADR-004:知识架构(Raw → Rules 五级 + Provenance)

- 状态:已接受(2026-08-14)
- 关联:KNOWLEDGE_SPEC.md、SOURCE_REGISTRY.csv

## 背景

不要直接把 GitHub 下载的东西全部扔进知识库;知识必须可溯源、可分级。

## 决策

1. 五级流水线:`raw → reviewed → normalized → rules → index`。
2. 三级认证:`L0 Raw → L1 Machine Reviewed → L2 Human Reviewed → Production`;核心计算规则必须 L2。
3. 每条知识必须带 provenance(source/sourceType/license/reviewStatus/confidence)。
4. 混合知识架构:确定性规则进结构化 Rule DB + 非结构化文献走向量检索。
5. 资料筛选用评分公式(0.20 热度 + 0.25 完整度 + 0.20 代码质量 + 0.15 文档 + 0.10 活跃度 + 0.10 许可证),不按 Star 排序。
6. 生产环境知识只读,更新走 PR/Review/Test/Merge/Deploy。

## 理由

- 让"Interpretation X supported by Rule A/B"成为可能,而非黑箱。
- 防止版权不明的电子书扫描件进入产品。
- 防止模型运行时篡改规则。

## 后果

- `knowledge/` 五级目录 + `research/source_registry.csv`。
- Stage 4 建立索引与检索;每条 Production Rule 必须有来源。
