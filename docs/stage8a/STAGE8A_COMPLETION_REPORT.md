# Stage 8-A Completion Report — Production Infrastructure Hardening

Date:2026-08-19 · Branch:stage8a-production-hardening · Base:stage7-productization(b914410)
Verdict:**PASS_WITH_WARNINGS / READY_FOR_STAGE8B**(可执行部分全部真实执行;环境受限项如实标注 BLOCKED_BY_ENVIRONMENT,§70)

## 结论摘要

Stage 8-A 将 Stage 7 的"单实例可运行"基础设施升级为"可部署/可迁移/可扩展/可恢复/可审计"的生产级基础设施骨架。
**平台核心零修改**(Calculator/Knowledge/Skill/LLM 未动一行);PostgreSQL/Redis 真实集成因沙箱无网络、无驱动,按规则标注 BLOCKED_BY_ENVIRONMENT —— 代码、schema、契约测试、迁移 dry-run 全部真实执行,未虚构任何 PASS。

## 子阶段完成矩阵

| # | 子阶段 | 状态 | 关键产物 |
|---|---|---|---|
| 8-A.1 | Audit | DONE | STAGE8A_AUDIT.md(状态矩阵 + 6 警告映射) |
| 8-A.2 | PostgreSQL Persistence | DONE(集成 BLOCKED) | db/sql-driver.ts(SqlDriver 参数化)+ db/migrations/001_init.sql + postgres-store.ts + postgres-reading-repository.ts |
| 8-A.3 | Data Migration | DONE(dry-run 真实执行;PG 执行 BLOCKED) | scripts/migrate-stage7-to-postgres.mjs(幂等/校验/快照 hash;源只读) |
| 8-A.4 | Repository Abstraction | DONE(验证) | FileSystem == InMemory == PG 同语义契约 + snapshot immutable 实测 |
| 8-A.5 | Distributed Rate Limit/Cache | DONE(Redis 集成 BLOCKED) | server/infra.ts:RateLimitStore + CacheStore 接口 + ProcessLocal 实现 + 版本化 key |
| 8-A.6 | Auth Hardening | DONE | assertProductionEnv 生产 fail-fast + instrumentation.ts 启动校验 |
| 8-A.7 | Authorization/Admin | DONE | ADR-020 角色模型;服务端 role 校验保持;ADMIN_EMAILS bootstrap 文档化 |
| 8-A.8 | CSP/Security | DONE | middleware nonce CSP(script-src nonce)+ 全路由覆盖 + x-request-id |
| 8-A.9 | Share HTTP Semantics | DONE | /share/[token] 改 route handler:无效/撤销/缺失 → 真实 404(§73.13) |
| 8-A.10 | Backup/Restore | DONE(文件存储真实执行;pg_dump 文档化未执行) | backup/restore 脚本 + 往返实测 + BACKUP_RESTORE.md |
| 8-A.11 | Observability | DONE | /api/health(liveness+readiness)+ STAGE8A_OBSERVABILITY.md |
| 8-A.12 | Deployment Readiness | DONE | DEPLOYMENT.md + .env.example 更新 |
| 8-A.13 | Regression/Production Gate | DONE | verify-stage8a 26/26 + 前序 45/45 + lint/typecheck/build/diff-check |

## Stage 7 六项警告的解决

| Stage 7 警告 | 8-A 处理 | 证据 |
|---|---|---|
| JsonStore 单实例 | SqlDriver + PostgresJsonStore/PostgresReadingRepository + 迁移工具 | §14-20;契约测试;迁移 dry-run |
| 进程内限流/缓存 | RateLimitStore/CacheStore 接口 + Redis adapter contract + 版本化 key(禁缓存私有数据) | §21-25;infra.ts |
| AUTH_SECRET 重启失效 | 生产 fail-fast(缺 AUTH_SECRET/KEY/APP_URL 启动即失败) | §27-28;verify 源码语义断言 + instrumentation |
| CSP inline 妥协 | nonce CSP(script-src nonce);style 保留 unsafe-inline(UI 内联样式限制,文档化) | §34;verify 真实 HTTP 断言 |
| 撤销 share 返回 200 | route handler 真实 404(不暴露 userId/email/隐私输入) | §38/§73.13;verify 真实 HTTP 断言 |
| ADMIN_EMAILS bootstrap | ADR-020 管理员模型(注册时 bootstrap 语义、变更流程、审计) | ADR-020 |

## 真实执行证据(非虚构)

- verify-stage8a:26/26 PASS(schema 解析/契约/迁移 dry-run/备份往返/env fail-fast/health/CSP nonce/share 404/5 Method create 烟雾);
- 前序全量回归:45/45 PASS(Stage 6 全部 + verify-stage7 29),零回归;
- lint 0 错误;typecheck 0 错误(web + 4 core 包);build 成功;git diff --check 干净;
- 迁移 dry-run 对真实 Stage 7 数据执行:775 readings / 157 meta / 10 孤儿 meta 被正确识别为跳过警告(数据质量问题的诚实呈现);
- 备份→恢复往返真实执行(探测目录,不动真实数据)。

## 环境受限项(§70 如实标注)

| 项 | 状态 | 说明 |
|---|---|---|
| PostgreSQL 真实集成 | BLOCKED_BY_ENVIRONMENT | 沙箱无网络,无法安装 pg 驱动;代码/schema/契约已就绪,注入 SqlDriver 即用 |
| Redis 真实集成 | BLOCKED_BY_ENVIRONMENT | 同上;adapter contract 已定义 |
| 迁移真实 PG 执行 | BLOCKED_BY_ENVIRONMENT | dry-run/validate/hash 已真实执行;执行步骤见 STAGE8A_MIGRATION.md |
| pg_dump 备份流程 | NOT EXECUTED | 流程文档化(BACKUP_RESTORE.md);文件存储备份为真实执行 |
| vitest | BLOCKED_BY_ENVIRONMENT | 沙箱禁止子进程 fork(tinypool EPERM);确定性验收由 45+26 verify 脚本覆盖 |

## 边界保证

- Calculator/Knowledge/Skill/LLM 零修改(与 Stage 7 基线 diff 可审计);
- 无新依赖加入(零新增依赖策略延续);
- 无新 Method、无支付能力(不在本 Stage 范围);
- Repository 抽象保留:FileSystemReadingRepository 与 PostgresReadingRepository 同接口;Reading snapshot 不可变(update 不改 chart 字段,实测)。

## 交付物

- docs/stage8a/:STAGE8A_AUDIT / STAGE8A_ARCHITECTURE / STAGE8A_DATABASE / STAGE8A_MIGRATION / STAGE8A_SECURITY / STAGE8A_ADMIN_MODEL / STAGE8A_OBSERVABILITY / BACKUP_RESTORE / DEPLOYMENT / STAGE8A_TEST_REPORT / STAGE8A_COMPLETION_REPORT
- docs/decisions/:ADR-018(生产数据库)/ ADR-019(分布式限流缓存)/ ADR-020(管理员模型)
- 代码:apps/web/src/server/{db/*,infra.ts,env.ts}、middleware.ts、instrumentation.ts、app/api/health、app/share/[token]/route.ts、next.config.ts、.env.example、.gitignore
- 脚本:scripts/{migrate-stage7-to-postgres,backup-stage7-data,restore-stage7-data,verify-stage8a}.mjs

## 停止条件

Stage 8-A 到此为止:未启动 Stage 8-B、未做支付、未新增 Method、未创建任何云账户。下一条明确指令再继续。
