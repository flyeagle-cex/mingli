# PROJECT_SPEC — 项目规格书(Stage 0 冻结版)

> 文档定位:项目总纲 / MVP 冻结声明 / 产品边界 / 验收依据
> 依据:《东方西方命理文化AI网站_DeepSeek_Harness_总规划书_V3.0》(下称"V3.0 规划书")
> 状态:Stage 0 冻结 · v0.1.0 · 2026-08-14

---

## 1. 一句话定义

构建一个面向年轻用户、以中国水墨美学为主视觉、同时覆盖东方传统术数与西方占星体系的互动式文化探索网站。

用户从"东方 / 西方"两条路线进入,选择具体方法,了解其文化背景与基本原理,输入必要信息后,由**独立的排盘计算引擎**生成结构化结果,再由 **Harness + Method Skill + 资料库**完成解释、追问和个性化互动。

本项目不是"一个 Prompt 套所有命理",而是一个可扩展的**多方法文化推演平台(Method Platform)**。

---

## 2. 冻结的 MVP 方法(2026-08-14 冻结)

### 2.1 东方(3 个)

| Method ID | 名称 | 类型 | 输入模型 | 选择理由 |
|---|---|---|---|---|
| `bazi` | 四柱八字 | 出生信息型 | 出生日期/时间/地点/性别(可选) | 用户认知度最高 |
| `liuren` | 大六壬 | 问题驱动型(时间+问题) | 日期时间/时区/问题 | 技术特色强,三式之首 |
| `meihua` | 梅花易数 | 问题驱动型(时间/数字起卦) | 日期时间或数字/问题 | 输入方式灵活 |

### 2.2 西方(2 个)

| Method ID | 名称 | 类型 | 输入模型 | 选择理由 |
|---|---|---|---|---|
| `astrology` | 西洋占星(Natal Chart) | 出生信息型 | 出生日期/时间/地点 | 西方核心入口 |
| `tarot` | 塔罗 | 问题驱动型 | 问题/牌阵/抽牌方式 | 互动性最强 |

### 2.3 冻结说明

- MVP 之外的方法(紫微、奇门、六爻、Transit、Synastry、Numerology 等)在 V1 阶段不实现,可在方法大厅显示"探索中 · Coming Soon"。
- 冻结后若要增删方法,必须通过 ADR 流程修改本文件(见 `docs/decisions/ADR-001-mvp-scope.md`)。
- 每个方法的完整定义见 `METHOD_REGISTRY.md`。
- ⚠️ **2026-08-14(ADR-007)**:V1 产品方法清单口径已更新,以 `apps/web/src/config/methods.ts` 为唯一真源(6 Active + 7 Coming Soon)。本节上表为 Stage 0 历史冻结名单,冲突处以 ADR-007 与 methods.ts 为准(如 liuren/meihua 为 Coming Soon,ziwei/liuyao/qimen 为 V1 Active)。
- ⚠️ **2026-08-14(Schema Review Gate / CR-001 APPROVED)**:核心 Schema `MethodId` 已扩展至 8 个成员(覆盖全部 V1 Active + liuren/meihua),三层概念(Schema Method / Product Method / Calculator Capability)见 ADR-009。

---

## 3. 核心原则(P0,不可违背)

1. **排盘与解释彻底分离**。LLM 永不负责计算干支、宫位、星体位置、四课三传、卦象等任何确定性结果。
2. **每个方法都是独立模块**(Method Adapter 统一接口,不共享内部算法)。
3. **事实、规则、解释三层分离**:计算事实(Calculator 输出)/ 规则证据(知识库)/ AI 解释(LLM 生成),三者不得混在同一层。
4. **每个核心方法独立 Skill**,Skill 只保存任务边界、调用顺序、工具选择、证据检索规则、输出 Schema 等流程性内容,不等于电子书。
5. **知识必须有来源(Provenance)**,引用可回溯。
6. **RAG 只负责"找证据",不负责排盘**。
7. **每个 Stage 必须有验收标准**,先跑通一个完整 Vertical Slice,再扩展方法。
8. **生产知识不可由 Agent 自动修改**(Read Only Knowledge,更新走 PR/Review/Test/Merge/Deploy)。

---

## 4. 产品目标

### 4.1 用户侧目标

用户进入网站后应当在 30 秒内理解:

1. 这里有什么方法;
2. 东方和西方有什么差别;
3. 每种方法需要输入什么;
4. 网站如何得出结果;
5. 哪些部分是确定性排盘,哪些部分属于解释性内容。

### 4.2 北极星指标

**Completed Meaningful Reading** = 用户完成排盘 + 成功获得解释 + 至少阅读/互动一定时长。

不把页面访问数(PV)当成功指标。

---

## 5. 产品边界与安全

### 5.1 定位声明

网站定位为:**传统文化、历史思想与互动娱乐探索工具**。

### 5.2 禁止的表达

- 你一定会……
- 你命中注定……
- 你绝对不能……
- 一定会发生灾难……

### 5.3 禁止用于替代

- 医疗判断
- 法律判断
- 高风险财务决策
- 紧急安全决策

建议措辞:"从该传统体系的解释框架看……""可以把它理解为一种象征性提示……""结果更适合作为文化探索和自我反思材料……"

### 5.4 Privacy by Design

- Data Minimization:只收集必要数据。
- 提供删除记录、不登录体验、清晰说明是否保存、默认不公开盘面、分享链接单独授权。

### 5.5 Security(进入 Stage 7 前必须满足)

- Server-side secrets,不向前端泄露模型 Key
- Rate Limit
- Zod / JSON Schema 校验
- Prompt Injection 防护(RAG 文档视为不可信输入)
- HTML Sanitization、CSP、CSRF 策略、日志脱敏

---

## 6. 非目标(Non-Goals, V1 明确不做)

- 不做付费测算、不做"大师在线"。
- 不做宿命化/恐吓式内容。
- 不做多语言(先中文)。
- 不做登录系统(MVP 阶段;Stage 7 再做)。
- 不做 Time Machine、Comparison、Learning Mode 等高级功能(Stage 8)。
- 不做 App / 小程序 / 公开 API(Stage 8)。

---

## 7. 技术栈(冻结)

| 层 | 选型 | 备注 |
|---|---|---|
| 前端 | Next.js(App Router)+ TypeScript | |
| 样式 | Tailwind CSS + 自建组件层 | shadcn/ui 风格,组件层自建 |
| 动画 | Framer Motion(少量、克制) | |
| 后端 | Next.js Server / Node.js | 复杂计算后期可拆 Python Service |
| 数据库 | PostgreSQL | 后期加 pgvector |
| Cache/Session | 开发期 DB + memory cache;后期 Redis | |
| AI | AIProvider 层(OpenAI/DeepSeek/Other) | 业务代码不绑定单一模型 |
| 测试 | Vitest(单元/Golden)+ Playwright(E2E) | |
| Monorepo | pnpm workspace(见 §8) | 本机可用 npm,CI 用 pnpm |

---

## 8. Monorepo 结构(冻结)

```
fate-platform/
├── apps/
│   ├── web/              # Next.js 前端
│   └── api/              # (预留)独立 API 服务
├── packages/
│   ├── ui/               # 设计系统组件
│   ├── schemas/          # 统一 Schema(TS 类型 + JSON Schema)
│   ├── time-engine/      # 统一时间服务
│   ├── method-core/      # Method Adapter 接口与核心框架
│   ├── knowledge-core/   # 知识库检索与证据
│   └── harness-client/   # DSH 集成客户端(预留)
├── methods/
│   ├── bazi/
│   ├── liuren/
│   ├── meihua/
│   ├── astrology/
│   └── tarot/
├── skills/
│   ├── shared/
│   ├── eastern/
│   └── western/
├── knowledge/
│   ├── raw/
│   ├── reviewed/
│   ├── normalized/
│   ├── rules/
│   └── index/
├── research/
│   ├── repository_registry.csv
│   ├── source_registry.csv
│   └── decisions/
├── tests/
│   ├── golden/
│   ├── integration/
│   └── e2e/
├── docs/
│   └── decisions/        # ADR
├── scripts/
├── PROJECT_SPEC.md       # 本文件
├── ARCHITECTURE.md
├── METHOD_REGISTRY.md
├── TIME_ENGINE_SPEC.md
├── METHOD_ADAPTER_SPEC.md
├── SKILL_SPEC.md
├── KNOWLEDGE_SPEC.md
├── TEST_STRATEGY.md
├── PROJECT_STATE.md
├── THIRD_PARTY.md
└── README.md
```

> 注:DSH Skill 的实际注册目录遵循 `<projectRoot>/.dsh/skills/` 单层约定,项目内 `skills/` 为抽象组织源,接入方式见 `SKILL_SPEC.md` §4。

---

## 9. 阶段路线(冻结)

| Stage | 名称 | 主要交付 | 完成标志 |
|---|---|---|---|
| 0 | 项目冻结与证据库 | 本组文档 + Registry + schemas + 可运行 skeleton | 见 §10 |
| 1 | UI 原型 | 首页/东西方/方法大厅/详情页/表单/Result & Chat Mock | 全路径 Mock 跑通 |
| 2 | 第一个完整方法 | 大六壬或八字的 Calculator+API+前端(无 AI) | 100 Golden Cases 通过 |
| 3 | 第一套 Skill | Method Skill + Calculator Tool + Evidence Tool + Method Router | 问题→解释链路通 |
| 4 | Knowledge/RAG | 资料去重/结构化/索引/Citation mapping | 每条 Production Rule 有来源 |
| 5 | AI Interpretation | Planner + Citation Checker + Consistency Checker,三模式 | 模型不改 Chart,引用可查 |
| 6 | 扩展到 5 个 MVP 方法 | 八字/大六壬/梅花/占星/塔罗全链路 | 每方法 Calculator+Skill+KB+Tests+UI |
| 7 | 产品化 | 登录/历史/收藏/分享/反馈/Analytics/Rate Limit/SEO/PWA | 生产就绪 |
| 8 | 高级功能 | 紫微/奇门/六爻/Transit/Synastry/Comparison 等 | 按需 |

---

## 10. Stage 0 验收标准(本 Stage 的 Definition of Done)

- [x] MVP 方法冻结(§2)
- [x] `PROJECT_SPEC.md`(本文件)
- [x] `ARCHITECTURE.md`
- [x] `METHOD_REGISTRY.md`
- [x] `REPOSITORY_REGISTRY.csv`(候选排盘库 + 评分)
- [x] `SOURCE_REGISTRY.csv`(资料/来源登记)
- [x] `TIME_ENGINE_SPEC.md`
- [x] `METHOD_ADAPTER_SPEC.md`
- [x] `SKILL_SPEC.md`(含 DSH 实际接入机制核实)
- [x] `KNOWLEDGE_SPEC.md`
- [x] `TEST_STRATEGY.md`
- [x] `schemas/`(统一 Chart / Reading / Message Schema)
- [x] `docs/decisions/` ADR(≥4 条)
- [x] Golden Cases 初稿(`tests/golden/`)
- [x] 可运行 Repo Skeleton(pnpm/npm workspace + 类型检查 + 基础测试通过)
- [x] `PROJECT_STATE.md` 初始化
- [x] `THIRD_PARTY.md` 初始化
- [x] README

> 验收红线:**核心 Method 接口冻结之前,不得开始大规模 UI 编码。**

---

## 11. 参考文档

- V3.0 规划书(上级目录):`../东方西方命理文化AI网站_DeepSeek_Harness_总规划书_V3.0.md`
- 本仓库内:见 §8 结构与 `README.md`