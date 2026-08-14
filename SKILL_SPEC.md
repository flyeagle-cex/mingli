# SKILL_SPEC — Method Skill 体系规格(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14
> 关联:ARCHITECTURE.md、METHOD_ADAPTER_SPEC.md、KNOWLEDGE_SPEC.md

---

## 1. Skill 定位

每个核心方法建立独立 Skill。Skill 保存的是**流程性操作知识**:

```text
任务边界
输入要求
调用顺序
工具选择
计算结果读取规则
证据检索规则
解释步骤
禁止事项
输出 Schema
异常处理
测试样例
```

Skill **不等于**:

- 一本 300 页电子书复制进 SKILL.md;
- 几万字超长 Prompt。

大量知识放在 `references/`、`knowledge/`、vector index、rule database。

---

## 2. 项目内 Skill 目录(抽象组织源)

```text
skills/
├── shared/
│   ├── time-normalization/     # 时间标准化
│   ├── citation-policy/        # 引用策略
│   ├── interpretation-style/   # 解释风格(轻解读/专业解读/学习版)
│   └── safety-policy/          # 安全边界与免责措辞
├── eastern/
│   ├── bazi/
│   ├── liuren/
│   └── meihua/
└── western/
    ├── astrology/
    └── tarot/
```

每个方法 skill 的源结构:

```text
liuren/
├── SKILL.md                    # 流程定义(见 §5 章节模板)
├── references/
│   ├── concepts.md             # 概念速查
│   ├── rules.md                # 规则摘要(与 knowledge/rules 互引)
│   ├── terminology.md          # 术语表
│   └── source-map.md           # 来源映射
├── schemas/
│   ├── input.schema.json       # 输入 Schema
│   └── output.schema.json      # 输出 Schema
├── tests/
│   ├── cases.json              # Skill 行为测试样例
│   └── expected.json
└── examples/
    └── walkthrough.md          # 完整走查示例
```

---

## 3. SKILL.md 章节模板(冻结)

```markdown
---
name: liuren
description: 大六壬排盘与解读的完整工作流...
whenToUse: 用户选择大六壬方法...
---

# Purpose
# When to use
# Required input
# Tools
# Workflow
# Evidence requirements
# Interpretation rules
# Output format
# Failure handling
# Prohibited behavior
# Examples
```

---

## 4. DSH 实际接入机制(已核实,2026-08-14)

> 依据:本机安装的 `@deepseek-ai/dsh` 及其插件
> (`dsh-skill-filesystem` / `dsh-skill` / `dsh-tool-skill` README)。

### 4.1 发现规则(当前版本事实)

- Skill 来源只支持**一层**目录:
  - `<root>/<name>/SKILL.md`(目录 bundle)
  - `<root>/<name>.md`(平铺 Markdown)
- **不支持**嵌套 `**/SKILL.md`(即 `skills/eastern/bazi/SKILL.md` 不会被自动发现)。
- 默认扫描根按 rank 排序:

| Rank | 来源 | 路径 |
|---|---|---|
| 100 | project-dsh | `<projectRoot>/.dsh/skills` |
| 200 | project-agents | `<projectRoot>/.agents/skills` |
| 300 | custom | `Config.customSkillDirs` |
| 400 | user-dsh | `$DSH_HOME/skills`(`~/.dsh/skills`) |
| 500 | user-agents | `$DSH_AGENTS_HOME/skills`(`~/.agents/skills`) |

- 项目根 = 包含 `.git` 的最近祖先目录;无 `.git` 时回退到当前 cwd。
- frontmatter 必填:`name`(kebab-case)、`description`;可选 `whenToUse`、`metadata`、`disable-model-invocation`、`user-invocable`。

### 4.2 本项目接入策略(冻结)

1. `skills/` 目录保留为**抽象组织源**(多层目录,便于人类维护)。
2. 实际可被 DSH 发现的 skill 注册到 `<projectRoot>/.dsh/skills/<name>/SKILL.md`(rank 100)。
3. 提供 `scripts/sync-skills.mjs`:**从 `skills/` 平铺生成 `.dsh/skills/`**(单层 bundle,含 frontmatter)。
4. 生成物纳入 git(保证任何 clone 后无需额外步骤即可被 DSH 发现)。
5. `SKILL.md` 内引用 `references/` 等资源时使用相对路径;DSH 通过 `resourceBase` 解析。

### 4.3 加载行为(事实)

- `skill(name)` 每次调用重新读取正文,正文编辑即时生效(无需失效协议)。
- 目录(digest)只包含 name+description 摘要,正文在调用时加载。
- 禁止把整本电子书塞进 SKILL.md——正文会直接进入工具历史上下文。

---

## 5. Skill 调用链(以大六壬为例,冻结)

```text
用户
↓
Method Router
↓
liuren Skill
↓ validate input
↓ time service
↓ liuren calculator (Tool)
↓ chart JSON
↓ rule retrieval (Evidence Tool)
↓ evidence bundle
↓ interpretation (LLM)
↓ result validator
↓ frontend
```

---

## 6. Tool 与 Skill 分离(冻结)

| 组件 | 职责 |
|---|---|
| `liuren_calculate`(Tool) | 只做 Input → Chart |
| `liuren_evidence`(Tool) | 只做 Chart → Evidence(知识检索) |
| Liuren Skill | 决定何时调用、怎么检查输入、怎么看结果、查哪些资料、怎样组织解释 |

Skill 中的工具调用必须显式列出,不允许 LLM 自由发挥调用任意工具。

---

## 7. Prompt 架构(冻结)

不建立巨大 Prompt。采用模块化:

```text
System Prompt
+ Method Skill(SKILL.md)
+ Chart JSON(确定性事实)
+ Retrieved Knowledge(证据)
+ User Question
```

按主题模块加载(如八字:"学习"只加载 study 模块),禁止所有规则同时注入(防上下文污染)。

---

## 8. Skill 评估(Stage 3 验收)

- 是否调用正确工具;
- 是否引用正确规则;
- 是否修改盘面事实;
- 是否出现幻觉;
- 极简模式 Benchmark:`Baseline LLM VS LLM+Skill VS LLM+Skill+RAG VS LLM+Skill+Calculator`。

---

## 9. Skill 版本化

每个 Skill 维护 `CHANGELOG.md`。规则变化必须记录,因为一次规则变化可能改变历史结果。

---

## 10. 待办(Stage 3 前)

- [ ] 编写 `shared/` 四个共享 Skill 初稿。
- [ ] 编写第一个方法 Skill(随 Stage 2/3 垂直切片)。
- [ ] 实现 `scripts/sync-skills.mjs` 并验证 `.dsh/skills/` 被 DSH 目录发现。
- [ ] 确认 `$DSH_HOME` 与 customSkillDirs 部署配置。
