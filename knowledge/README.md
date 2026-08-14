# knowledge/ — 知识库五级流水线

```
knowledge/
├── raw/          # L0 原始材料(不直接使用)
├── reviewed/     # L1 机器/人工审查通过
├── normalized/   # 结构化、去重
├── rules/        # 可执行规则(结构化 Rule DB)
└── index/        # 检索索引(关键词/embedding)
```

原则(见 KNOWLEDGE_SPEC.md):

- 五级流水线:Raw → Reviewed → Normalized → Rules → Indexed
- 三级认证:L0 Raw → L1 Machine Reviewed → L2 Human Reviewed → Production
- **核心计算规则必须进入 L2**
- 每条知识必须带 provenance(source/license/reviewStatus)
- 生产知识只读,更新走 PR/Review/Test/Merge/Deploy

> 状态:Stage 0 仅建立目录,内容随 Stage 4 填充。
