# PROJECT_STATE — 项目状态文件

> 每次 Harness / Codex 工作结束都更新本文件。

## Current Stage

**Stage 0 — 项目冻结与证据库(已完成,进入 Stage 1 前置收尾)**

## Stage 0 进度

- [x] 冻结 MVP 方法(八字/大六壬/梅花/占星/塔罗)
- [x] 建仓库(`fate-platform/`,git init,首次 commit 已提交)
- [x] 建目录(monorepo 骨架)
- [x] 定统一 Schema(`packages/schemas`,构建通过)
- [x] 定 Method Adapter(`packages/method-core`,构建+验证通过)
- [x] 搜集候选 GitHub Repo(5 个调研子代理全部完成)
- [x] 搜集资料(SOURCE_REGISTRY)
- [x] 给 Repo 打分(REPOSITORY_REGISTRY,含评分与 shortlist)
- [x] 选第一个 Calculator(ADR-005:大六壬,蓝本 mingyu)
- [x] 构造 Golden Cases(初稿:tarot-001 / liuren-001)
- [x] 验证 Harness Skill/Tool 接入(已核实 DSH 实际机制,见 SKILL_SPEC.md §4)
- [x] 写 Architecture Decision(ADR-001~005)
- [x] 可运行 Repo Skeleton 验证(`node scripts/verify-skeleton.mjs` 7 项通过;typecheck 通过)

## Completed

- 项目文档全部初稿:PROJECT_SPEC / ARCHITECTURE / METHOD_REGISTRY / METHOD_ADAPTER_SPEC / TIME_ENGINE_SPEC / SKILL_SPEC / KNOWLEDGE_SPEC / TEST_STRATEGY / THIRD_PARTY / README
- DSH Skill 注册机制核实(单层发现、`.dsh/skills` 项目根、frontmatter 要求)
- 5 份引擎调研:bazi(lunar-javascript 首选)/ liuren(mingyu 蓝本自研)/ meihua(mingyu 蓝本+自研 meihua-core)/ astrology(astronomia 首选)/ tarot(Tarotoo 数据 + 自研引擎)
- 首次 git commit

## Blocked

- 无

## Known Issues

- **沙箱限制**:① npm 安装需 `--ignore-scripts`(esbuild postinstall 的 spawn 被禁);② vitest 无法在沙箱内运行(内部 spawn 子进程 EPERM),已用 `scripts/verify-skeleton.mjs` 等价验证;③ 调研子代理无法直连 GitHub API,registry 中部分 star/许可证为估计或 unknown,需联网后人工复核(重点:mingyu、taibu、meihuayishu 的 LICENSE)。
- 大六壬月将/贵人规则流派分歧需在 Stage 2 算法设计时冻结为 ADR。
- 塔罗数据候选 Tarotoo HF 数据集许可证已确认 MIT,但字段结构需下载核实。
- vitest 测试文件(`mock-adapter.test.ts`)已就绪,正式 CI 环境运行。

## Next Tasks(Stage 1 前置)

1. ~~完成 skeleton 验证~~(已完成)
2. 联网后核实 REPOSITORY_REGISTRY.csv 中 unknown 字段(mingyu/taibu/meihuayishu LICENSE 优先)。
3. clone mingyu 核实六壬模块覆盖度(天地盘/四课/三传/六亲/月将/贵人/旬空/年命)与梅花模块(体用/互卦/变卦)。
4. 大六壬算法流派口径冻结(ADR-006)。
5. Golden Cases 回填(expected 由手排/双源对拍)。
6. 开始 Stage 1(UI 原型,Mock 数据)。

## Architecture Decisions

见 `docs/decisions/ADR-001` ~ `ADR-005`。
