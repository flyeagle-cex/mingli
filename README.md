# fate-platform

东方 × 西方命理文化 AI 网站 — Monorepo。

> 核心原则:**确定性计算负责"排盘",资料与规则负责"证据",Skill 负责"流程",LLM 负责"解释与交互"。**

## 状态

**Stage 0(项目冻结与证据库)进行中** — 见 `PROJECT_STATE.md`。

## 项目文档

| 文档 | 说明 |
|---|---|
| `PROJECT_SPEC.md` | 项目规格书(MVP 冻结) |
| `ARCHITECTURE.md` | 系统架构 |
| `METHOD_REGISTRY.md` | 方法注册表 |
| `METHOD_ADAPTER_SPEC.md` | 方法适配器接口 |
| `TIME_ENGINE_SPEC.md` | 统一时间服务 |
| `SKILL_SPEC.md` | Skill 体系(含 DSH 接入机制) |
| `KNOWLEDGE_SPEC.md` | 知识库架构 |
| `TEST_STRATEGY.md` | 测试策略 |
| `docs/decisions/` | ADR 决策记录 |
| `THIRD_PARTY.md` | 第三方依赖与许可证 |

上级目录另有 V3.0 总规划书:`../东方西方命理文化AI网站_DeepSeek_Harness_总规划书_V3.0.md`

## 目录结构

```text
apps/         # web(Next.js)、api(预留)
packages/     # ui / schemas / time-engine / method-core / knowledge-core / harness-client
methods/      # bazi / liuren / meihua / astrology / tarot
skills/       # 抽象 Skill 源(shared/eastern/western)
knowledge/    # raw → reviewed → normalized → rules → index
research/     # repository_registry.csv / source_registry.csv
tests/        # golden / integration / e2e
docs/         # ADR
scripts/      # 工具脚本(如 sync-skills)
```

## 开发

```bash
# 安装依赖(本机使用 npm workspace;沙箱环境用 --ignore-scripts 跳过 postinstall)
npm install

# 类型检查
npm run typecheck

# 测试(正式 CI:vitest)
npm run test

# 构建
npm run build

# 骨架验证(DSH 沙箱内 vitest 因命名管道限制不可用,用 Node 原生验证编译产物)
node scripts/verify-skeleton.mjs
```

> 已知环境限制:当前 DSH 沙箱禁止进程通过命名管道捕获子进程输出,导致 vitest(内部 spawn 子进程)无法运行,报 `spawn EPERM`。已提供 `scripts/verify-skeleton.mjs` 作为沙箱内的等价验证;正式 CI/本机正常环境仍使用 vitest。

## MVP 方法

- 东方:八字 `bazi`、大六壬 `liuren`、梅花易数 `meihua`
- 西方:西洋占星 `astrology`、塔罗 `tarot`

## 安全与边界

网站定位为传统文化探索与互动娱乐工具,不替代医疗、法律、财务等专业意见;避免宿命化与恐吓式表达。

## License

本项目代码部分(未定,见 `THIRD_PARTY.md` 与各依赖许可证)。
