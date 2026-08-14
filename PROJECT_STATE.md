# PROJECT_STATE — 项目状态文件

> 每次 Harness / Codex 工作结束都更新本文件。

## Current Stage

**Stage 1-B — Product Landing + Method Halls(已完成,待 checkpoint)**

## Stage 1-B 进度

- [x] Product Method Configuration 单一真源(`apps/web/src/config/methods.ts`):6 Active + 7 Coming Soon
- [x] 产品首页 `/`:Hero + 东西方双入口 + 六种探索方式 + 平台工作方式 + 文化声明
- [x] Design Preview 迁移至 `/dev/design-system`
- [x] 东方大厅 `/east`(4 Active + 5 Coming Soon)
- [x] 西方大厅 `/west`(2 Active + 2 Coming Soon)
- [x] `/method/[slug]` Placeholder(6 active;liuren 等 coming-soon 显示探索中;未知 404)
- [x] 新增通用组件:PageHero / SectionHeading / MethodStatusBadge / MethodGrid / MethodHall
- [x] Product Config 测试已写(`methods.test.ts`,8 用例;沙箱 vitest 不可用,CI 跑)
- [x] 验证:lint / typecheck / build / verify-skeleton / diff-check 全部 PASS
- [x] STAGE1_B_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE_1C)

## Stage 1-A 进度

- [x] `apps/web` 建立 Next.js + TypeScript + App Router + Tailwind workspace(独立可运行)
- [x] Design Tokens 单一真源(`packages/ui/src/tokens/tokens.css` + `tokens.ts`)
- [x] Typography 体系(Display/Heading/Body/Caption/Label + 系统字体栈 fallback)
- [x] `packages/ui` 首批 16 个基础组件(Button/Card/Container/Section/Badge/Input/Select/Textarea/Tabs/Dialog/Navigation/Footer/MethodCard/LoadingState/EmptyState/ErrorState)
- [x] Application Shell(Header/Main/Footer)+ 路由 `/`、not-found、loading、error;占位页 /east /west /about
- [x] 响应式(375/768/1440,移动优先)+ 可访问性(semantic HTML/keyboard/focus-visible/aria/reduced-motion)
- [x] Mock Infrastructure(liuren mock chart/reading/conversation,遵循冻结 Schema,标记 MOCK_ONLY/NOT_REAL_CALCULATION)
- [x] ESLint 正式配置(`npm run lint` 真实检查 web,非 no-op)
- [x] 验证:lint / typecheck / build(compile 模式)/ verify-skeleton 全部 PASS
- [x] STAGE1_A_REPORT.md 生成(Verdict: **PASS_WITH_WARNINGS / READY_FOR_STAGE_1B**)
- [x] 提交并打 tag `stage1a-pass`

## Completed(历史)

- Stage 0 全部交付(见 `STAGE0_REPAIR_REPORT.md`),已冻结 `stage0-pass` tag
- Stage 1-A 全部交付(见 `STAGE1_A_REPORT.md`),已冻结 `stage1a-pass` tag
- 项目文档:PROJECT_SPEC / ARCHITECTURE / METHOD_REGISTRY / METHOD_ADAPTER_SPEC / TIME_ENGINE_SPEC / SKILL_SPEC / KNOWLEDGE_SPEC / TEST_STRATEGY / THIRD_PARTY / README
- 5 份引擎调研 + REPOSITORY_REGISTRY.csv + SOURCE_REGISTRY.csv + Golden Cases 初稿
- ADR-001 ~ ADR-006

## Blocked

- 无

## Known Issues

- **沙箱限制**:① npm 安装需 `--ignore-scripts`;② vitest 无法在沙箱内运行(spawn EPERM),用 `scripts/verify-skeleton.mjs` 替代;③ **Next.js 标准 `next build` 的静态导出(generate)阶段在沙箱内失败**(spawn EPERM / workerThreads DataCloneError),`apps/web` build script 采用 `--experimental-build-mode compile`(已验证 exit 0,完整编译+页面生成),`build:full` 保留标准 build 供正常环境/CI;④ 调研子代理无法直连 GitHub API,registry 部分字段为估计/unknown,需联网复核。
- 大六壬月将/贵人规则流派分歧需在 Stage 2 冻结为 ADR。
- 塔罗 Tarotoo 数据集字段结构需下载核实。

## Next Tasks

1. ~~Stage 1-A~~(已完成:`stage1a-pass`)
2. ~~Stage 1-B:方法大厅与产品首页~~(已完成,待 checkpoint tag)
3. 提交 Stage 1-B 并打 checkpoint tag(如 `stage1b-pass`),等待评审。
4. Stage 1-C:单个方法详情页 + 输入表单 + 结果展示(Mock)(在 Stage 1-B 报告通过后)。
5. (保留 warning)正常环境补验 `build:full`(标准 next build 静态导出)。
6. (保留 warning)Vitest 环境恢复或 CI 后补组件单元测试与 Product Config 测试。
7. 联网后核实 REPOSITORY_REGISTRY.csv unknown 字段(mingyu LICENSE 优先)。
8. 大六壬算法流派口径冻结(ADR-007)。
9. Golden Cases 回填(expected 由手排/双源对拍)。
10. CR-001:Schema MethodId 扩展(ziwei/liuyao/qimen),Stage 3 引擎接入前解决。

## Architecture Decisions

见 `docs/decisions/ADR-001` ~ `ADR-006`。
