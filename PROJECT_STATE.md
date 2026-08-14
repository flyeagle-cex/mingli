# PROJECT_STATE — 项目状态文件

> 每次 Harness / Codex 工作结束都更新本文件。

## Current Stage

**Stage 0 — 项目冻结与证据库(进行中,接近完成)**

## Stage 0 进度

- [x] 冻结 MVP 方法(八字/大六壬/梅花/占星/塔罗)
- [x] 建仓库(`fate-platform/`,git init)
- [x] 建目录(monorepo 骨架)
- [x] 定统一 Schema(`packages/schemas`)
- [x] 定 Method Adapter(`packages/method-core` + SPEC)
- [x] 搜集候选 GitHub Repo(调研子代理,部分完成)
- [x] 搜集资料(SOURCE_REGISTRY 初稿)
- [x] 给 Repo 打分(REPOSITORY_REGISTRY 初稿)
- [x] 选第一个 Calculator(ADR-005:大六壬)
- [x] 构造 Golden Cases(初稿)
- [x] 验证 Harness Skill/Tool 接入(已核实 DSH 实际机制,见 SKILL_SPEC.md §4)
- [x] 写 Architecture Decision(ADR-001~005)
- [ ] 可运行 Repo Skeleton 验证(类型检查/测试通过)——进行中

## Completed

- 项目文档全部初稿:PROJECT_SPEC / ARCHITECTURE / METHOD_REGISTRY / METHOD_ADAPTER_SPEC / TIME_ENGINE_SPEC / SKILL_SPEC / KNOWLEDGE_SPEC / TEST_STRATEGY / THIRD_PARTY / README
- DSH Skill 注册机制核实(单层发现、`.dsh/skills` 项目根、frontmatter 要求)

## Blocked

- 无

## Known Issues

- 调研子代理沙箱无法直连 GitHub API,REPOSITORY_REGISTRY.csv 中部分 star 数/最后更新时间为估计值,许可证需人工复核(已在 CSV 中标注)。
- 大六壬月将/贵人规则流派分歧需在 Stage 2 算法设计时确认。
- 塔罗数据候选 Tarotoo HF 数据集许可证已确认 MIT,但字段结构需下载核实。

## Next Tasks(Stage 1 前置)

1. 完成 `npm install` + `npm run typecheck` + `npm run test` 验证 skeleton。
2. 汇总三份剩余调研(八字/大六壬/梅花)写入 REPOSITORY_REGISTRY.csv。
3. Golden Cases 初稿补齐。
4. 提交首次 commit。
5. 开始 Stage 1(UI 原型,Mock 数据)。

## Architecture Decisions

见 `docs/decisions/ADR-001` ~ `ADR-005`。
