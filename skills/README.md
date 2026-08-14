# skills/ — 抽象 Skill 组织源

本目录是 Skill 的**人类可维护的抽象结构**(多层目录)。实际被 DSH 发现的 bundle 由 `scripts/sync-skills.mjs` 生成到 `<projectRoot>/.dsh/skills/`(单层,见 SKILL_SPEC.md §4)。

```
skills/
├── shared/          # 跨方法共享 Skill
│   ├── time-normalization/
│   ├── citation-policy/
│   ├── interpretation-style/
│   └── safety-policy/
├── eastern/
│   ├── bazi/
│   ├── liuren/
│   └── meihua/
└── western/
    ├── astrology/
    └── tarot/
```

每个 Skill bundle 结构:

```
<name>/
├── SKILL.md          # 流程定义(frontmatter: name/description/whenToUse)
├── references/       # concepts / rules / terminology / source-map
├── schemas/          # input / output JSON Schema
├── tests/            # cases.json / expected.json
└── examples/         # walkthrough.md
```

> 状态:Stage 0 仅建立结构,内容随 Stage 2/3 垂直切片填充。
