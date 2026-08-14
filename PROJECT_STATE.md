# PROJECT_STATE — 项目状态文件

> 每次 Harness / Codex 工作结束都更新本文件。

## Current Stage

**Schema Review Gate — Stage 3 前架构与 Schema 准入审查(已完成,待 checkpoint)**

## Stage 2 进度

- [x] `stage1c-pass` tag 冻结(2026-08-14,基于 `aa87e69`)
- [x] ADR-007 执行路线重排(权威路线 = Stage 1-A/B/C 后产品路线;ADR-005 supersede;Stage 3 首个真实 Calculator = bazi)
- [x] Tokens 扩展:水墨衍生色(paper-deep/ink-wash-1~4/seal-deep/gold-soft)+ `--ease-brush` + `--motion-ambient`(既有 token 零改动)
- [x] 宣纸底纹(body 多组极淡 radial-gradient 墨晕,零图片)+ `::selection` 朱砂淡染
- [x] CSS/SVG 轻量动效:InkWashBackground(远山三叠+朱砂日印 / 星野+银月)、笔锋墨线 `brush-in`、标题 `fade-up`、墨渍漂移 `ink-drift`;全部尊重 prefers-reduced-motion
- [x] 全站统一:PageHero / SectionHeading / MethodCard / Navigation / Footer / Header 水墨化
- [x] 重点精修:首页双入口+步骤圆印、东方/西方双大厅(经共享组件零页面改动)、八字页 Hero/文化提示墨框/命盘(四柱竖排+日主朱砂强调+ink-panel)
- [x] 验证:lint / typecheck / build(compile)/ verify-skeleton 7/7 / diff-check / CSS 产物 / 服务端产物 全部 PASS
- [x] STAGE2_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_SCHEMA_REVIEW_GATE)
- [x] 提交并打 checkpoint tag `stage2-pass`(aa52fa8)

## Schema Review Gate 进度

- [x] 冻结基线:git 核查(分支 stage1-ui-prototype / HEAD aa52fa8 = stage2-pass / 工作树干净 / main 未动)
- [x] 修正 Stage 2 验收口径:READY_FOR_STAGE3 → READY_FOR_SCHEMA_REVIEW_GATE(不重写历史)
- [x] 完整审查 Stage 0 冻结 Schema(schemas 5 文件 + method-core adapter/router/errors + web mocks/config/golden)
- [x] Schema Inventory 与 Method Identity 三层概念(Schema Method / Product Method / Calculator Capability,ADR-009)
- [x] **CR-001 APPROVED**:MethodId 扩展至 8 个成员(ziwei/liuyao/qimen + 保留 liuren/meihua),schemas@0.2.0,SCHEMA_METHOD_IDS 运行时全集
- [x] FortuneChartInput 新增 `useTrueSolarTime?`(契约:V1 默认 false;true 未实现 → warning/unsupported,禁止静默忽略)
- [x] 冻结 `BaziChartData` 正式类型(schemas/src/bazi.ts)+ Stage 3 Input/Output/Calculator 契约(ADR-009)
- [x] method-core 新增 CalculatorTool 契约(calculator-tool.ts,复用 MethodAdapter,无真实算法)
- [x] Mock → Real 兼容:web mock 迁移到 BaziChartData(保留 MOCK_ONLY/NOT_REAL_CALCULATION/confidence 0/warnings/MockNotice)
- [x] `schemaSupported` 语义澄清 = Schema 表达力(非 Calculator 能力);ziwei/liuyao/qimen → true
- [x] 编译期类型测试(schemas type-tests + web methods.type-test,tsc 验证)+ verify-schema-gate.mjs(运行时 6/6)
- [x] Golden Cases 审查:bazi 0 例已核验(GAP 记录,模板 golden-001 UNVERIFIED/PLACEHOLDER;不伪造 Ground Truth)
- [x] 验证:lint 0/0 / typecheck / build / verify-skeleton 7/7 / verify-schema-gate 6/6 / diff-check 全部 PASS
- [x] SCHEMA_REVIEW_GATE_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE3)

## Stage 1-C 进度

- [x] `/method/bazi` 从 Placeholder 升级为完整 UX Prototype(Mock Only)
- [x] Bazi 方法介绍页(Hero/简介/适合探索/原理/文化提示)
- [x] `BirthInputForm`(可复用:日期/时间/地点必填 + 校验 + aria 关联 + 高级设置折叠)
- [x] Reading Flow 状态机(idle → loading → result,React local state)
- [x] Bazi Mock 数据(严格遵循冻结 Schema,calculationConfidence=0)
- [x] BaziChartMock(四柱 + 五行,全部 MOCK)
- [x] 轻解读 / 专业命盘 Tabs + Evidence 占位
- [x] FollowUpChat(Mock Conversation,固定回复)
- [x] 重新填写流程
- [x] 验证:lint / typecheck / build / verify-skeleton / diff-check 全部 PASS
- [x] STAGE1_C_REPORT.md(Verdict: PASS_WITH_WARNINGS / READY_FOR_STAGE2)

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
- Stage 1-B 全部交付(见 `STAGE1_B_REPORT.md`),已冻结 `stage1b-pass` tag
- Stage 1-C 八字 UX Prototype(见 `STAGE1_C_REPORT.md`),已冻结 `stage1c-pass` tag
- 项目文档:PROJECT_SPEC / ARCHITECTURE / METHOD_REGISTRY / METHOD_ADAPTER_SPEC / TIME_ENGINE_SPEC / SKILL_SPEC / KNOWLEDGE_SPEC / TEST_STRATEGY / THIRD_PARTY / README
- 5 份引擎调研 + REPOSITORY_REGISTRY.csv + SOURCE_REGISTRY.csv + Golden Cases 初稿
- ADR-001 ~ ADR-007(ADR-005 已被 ADR-007 取代)

## Blocked

- 无

## Known Issues

- **沙箱限制**:① npm 安装需 `--ignore-scripts`;② vitest 无法在沙箱内运行(spawn EPERM),用 `scripts/verify-skeleton.mjs` 替代;③ **Next.js 标准 `next build` 的静态导出(generate)阶段在沙箱内失败**(spawn EPERM / workerThreads DataCloneError),`apps/web` build script 采用 `--experimental-build-mode compile`(已验证 exit 0,完整编译+页面生成),`build:full` 保留标准 build 供正常环境/CI;④ 调研子代理无法直连 GitHub API,registry 部分字段为估计/unknown,需联网复核。
- 大六壬月将/贵人规则流派分歧需在后续阶段冻结为 ADR(ADR-008)。
- ~~CR-001(Schema MethodId 扩展)~~ 已于 Schema Review Gate 解决(APPROVED,见 ADR-009);coming-soon 方法(xiaoliuren/taiyi/qizheng/lenormand/numerology)不在 Schema MethodId 中,如未来进入 Active 需新 CR。
- **Golden Case GAP**:bazi 已核验 0 例(模板已冻结),Stage 3 最终"Calculator verified"前必须与万年历对拍 ≥50 例;npm audit 8 项漏洞为既有依赖告警,非本 Gate 引入。
- 塔罗 Tarotoo 数据集字段结构需下载核实。
- **Stage 2 浏览器视觉验收后补**(沙箱无浏览器;远山/星野/动效观感需正常环境 375/768/1440 实测)。

## Next Tasks

1. ~~Stage 1-A~~(✅ `stage1a-pass`)
2. ~~Stage 1-B~~(✅ `stage1b-pass`)
3. ~~Stage 1-C 八字 UX Prototype~~(✅ `stage1c-pass`)
4. ~~Stage 2 水墨视觉强化~~(✅ `stage2-pass`)
5. ~~Schema Review Gate~~(✅ 已完成,待 checkpoint tag `schema-gate-pass`)
6. 提交 Schema Review Gate 并打 checkpoint tag,等待评审。
7. (ADR-007/ADR-009 已记录)Stage 3:首个真实 Calculator = bazi(基于 lunar-javascript,遵循冻结 Input/Output/BaziChartData/Calculator 契约)+ Golden Cases 对拍(≥50 例,当前 GAP)+ 首个垂直切片 Skill 链路;liuren 延后并保持 Coming Soon。
8. (保留 warning)正常环境补验 `build:full` + 浏览器视觉验收(首页/双大厅/八字,含 reduced-motion)。
9. (保留 warning)Vitest 环境恢复或 CI 后补单元测试(组件/Product Config/Bazi Flow;类型断言已由 tsc type-tests 承担)。
10. 联网后核实 REPOSITORY_REGISTRY.csv unknown 字段(mingyu LICENSE 优先)。
11. 大六壬算法流派口径冻结(ADR-008)。
12. Golden Cases 回填(bazi 优先:万年历对拍 ≥50 例;liuren/tarot 结构已冻结)。

## Architecture Decisions

见 `docs/decisions/ADR-001` ~ `ADR-007`。ADR-005 已被 ADR-007 取代(bazi 首个 Calculator / liuren 保持 Coming Soon / 权威路线 = Stage 1-A/B/C 后产品路线)。

## Decision Log

- 2026-08-14 **ADR-007 执行路线重排**:权威执行路线 = Stage 1-A/B/C 后产品路线;ADR-005 正式 supersede;Stage 3 首个真实 Calculator = `bazi`;V1 产品方法清单以 `apps/web/src/config/methods.ts` 为准,liuren 保持 Coming Soon。
- 2026-08-14 **Schema Review Gate / CR-001 APPROVED**:核心 Schema `MethodId` 扩展至 8 个成员(ziwei/liuyao/qimen + 保留 liuren/meihua),schemas@0.2.0;`schemaSupported` 语义澄清 = Schema 表达力。**ADR-009 Method Identity 三层概念与 Stage 3 Bazi Calculator 契约**:Schema Method / Product Method / Calculator Capability 分离;Input(useTrueSolarTime 默认 false)/Output(FortuneChart<BaziChartData>)/BaziChartData(Stage 3A:四柱+五行+十神;大运 3B)契约冻结;CalculatorTool 契约落码。