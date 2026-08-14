# KNOWLEDGE_SPEC — 知识库架构规格(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14
> 关联:ARCHITECTURE.md §3.11、REPOSITORY_REGISTRY.csv、SOURCE_REGISTRY.csv

---

## 1. 定位

知识库是"证据层"。**RAG 只负责找资料,不负责排盘**。

```text
Calculator → Chart
RAG        → Evidence
最终: Chart + Evidence → LLM
```

---

## 2. 知识流水线(冻结)

不要直接把 GitHub 下载的东西全部扔进去。五级流水线:

```text
Raw
↓
Reviewed
↓
Normalized
↓
Rules
↓
Indexed
```

### 目录

```text
knowledge/
├── raw/          # 原始材料(不直接使用)
├── reviewed/     # 人工/机器审查通过的
├── normalized/   # 结构化、去重
├── rules/        # 可执行规则(结构化 Rule DB)
└── index/        # 检索索引(关键词/embedding)
```

### 三级认证

```text
L0 Raw
↓
L1 Machine Reviewed
↓
L2 Human Reviewed
↓
Production
```

**核心计算规则必须进入 L2。** L2 之前的资料不得进入生产解释链路。

---

## 3. 知识条目结构(冻结)

```json
{
  "id": "liuren-rule-001",
  "method": "liuren",
  "type": "rule",
  "content": "……",
  "source": "《六壬大全》卷X",
  "sourceType": "book",
  "page": 123,
  "confidence": "high",
  "reviewStatus": "reviewed",
  "tags": ["四课", "三传"],
  "provenance": {
    "license": "public-domain",
    "verifiedBy": "human",
    "verifiedAt": "2026-08-14"
  }
}
```

---

## 4. Rule Engine(冻结)

确定性规则适合结构化,不要全部依赖向量检索:

```json
{
  "ruleId": "xxx",
  "conditions": [],
  "result": {},
  "source": {}
}
```

最终采用**混合知识架构**:

```text
Structured Rule DB(确定性规则,规则引擎执行)
+
Vector Retrieval(非结构化文献,语义检索)
```

---

## 5. Provenance(溯源)

未来回答可以告诉系统:

```text
Interpretation X
supported by
Rule A
Rule B
```

而不是完全黑箱。每条知识必须带 `source`、`sourceType`、`license`、`reviewStatus`。

---

## 6. 资料筛选(GitHub 来源)

不按 Star 数排序,用评分公式:

```text
Repository Score =
0.20 × Popularity
+ 0.25 × Completeness
+ 0.20 × Code Quality
+ 0.15 × Documentation
+ 0.10 × Activity
+ 0.10 × License
```

外加人工检查:

- 算法有没有测试
- 输入输出有没有定义
- 是否真的实现核心排盘
- 是否只是 UI Demo
- 是否多年没人维护
- 是否存在明显错误
- License 是否允许使用
- 资料来源是否说明

结果写入 `research/repository_registry.csv`(见 Stage 0 交付物)。

---

## 7. 知识优先级(许可证)

```text
Public Domain 古籍
↓
明确开放授权资料
↓
MIT / CC Skill
↓
自行整理知识
↓
仅供研究的版权不明确资料
```

禁止直接进入产品:无许可证、版权状态不明确、现代电子书扫描件、未授权现代译文。

---

## 8. 生产环境规则(冻结)

- 生产 Agent **只读知识**。
- 知识更新必须走:`PR → Review → Test → Merge → Deploy`。
- 不要让模型在运行时自己写 Production Rules。

---

## 9. 检索接口(草案)

```ts
// packages/knowledge-core/src/retriever.ts
export interface KnowledgeRetriever {
  search(method: MethodId, query: string, opts: {
    topK: number;
    types?: Array<'rule' | 'concept' | 'terminology' | 'classic'>;
  }): Promise<EvidenceEntry[]>;
}
```

V1 先做 Markdown/JSON → metadata → 关键词/embedding 检索,后期升级 pgvector。

---

## 10. 本 Stage 交付物

- `research/source_registry.csv` — 资料来源登记(书籍/文档/网站,含许可证状态)。
- `research/repository_registry.csv` — 候选代码仓库评分。
- `knowledge/` 目录结构(空的,待 Stage 4 填充)。
