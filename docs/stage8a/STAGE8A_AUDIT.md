# Stage 8-A Production Infrastructure Audit

Date:2026-08-16 · Branch:stage8a-production-hardening · Base:stage7-productization(b914410)

## Status Matrix

| Domain | Status | Evidence |
|---|---|---|
| Database | DEVELOPMENT_ONLY | JsonStore 文件存储(.data/stage7);无 PostgreSQL |
| Repository | PARTIAL | ReadingRepository 接口 + FileSystem/InMemory 实现;无 PG 实现 |
| Migration | MISSING | 无 Stage7→PG 迁移工具 |
| Auth | PARTIAL | scrypt+会话齐全;AUTH_SECRET 缺省仅警告(生产需 fail-fast) |
| Session | PARTIAL | token 哈希存储 ✓;生产重启需 AUTH_SECRET |
| Admin Role | PARTIAL | role 已持久化(user.role);ADMIN_EMAILS 仅注册时 bootstrap ✓;缺模型文档 |
| Rate Limit | DEVELOPMENT_ONLY | 进程内 FixedWindowRateLimiter;多实例失效 |
| Cache | DEVELOPMENT_ONLY | 进程内 TTL;无 adapter contract |
| Analytics | PARTIAL | JSONL;ephemeral 环境可能丢失(需说明) |
| Logging | PARTIAL | JSONL + PlatformObserver;无 console structured 输出给平台收集 |
| Request ID | PRODUCTION_READY | middleware x-request-id ✓ |
| Share | PARTIAL | 32B token ✓;**revoked 页 streaming 返回 200** |
| Backup/Restore | MISSING | 无备份/恢复流程 |
| Environment | PARTIAL | .env.example ✓;无生产 fail-fast 校验 |
| Deployment | MISSING | 无 DEPLOYMENT 文档 |
| PWA | PARTIAL | manifest-only(有意不加 SW) |
| Security Headers | PARTIAL | 有;script 'unsafe-inline' 待 nonce 化 |
| CSP | PARTIAL | inline 允许(Stage 7 warning) |
| Tests | PARTIAL | 45 verify + e2e;无 DB/repo-contract/迁移测试 |

## Stage 7 Six Warnings → Stage 8-A Mapping

| # | Warning | 8-A 处理 |
|---|---|---|
| 1 | JsonStore 单实例 | PostgresStore + 迁移工具(本环境无 PG → 集成标记 BLOCKED_BY_ENVIRONMENT,代码/契约/schema 测试齐全) |
| 2 | 进程内限流/缓存 | RateLimitStore + CacheStore 接口 + Redis adapter contract + 安全 fallback(ADR-019) |
| 3 | AUTH_SECRET 重启失效 | 生产 fail-fast(instrumentation.ts)+ env 校验 |
| 4 | CSP inline | middleware nonce CSP(script-src nonce;style inline 保留并文档化) |
| 5 | share revoked 200 | 路由级数据预检 + 真 404(410 语义选 404) |
| 6 | ADMIN_EMAILS bootstrap | 已是 bootstrap(仅注册时用);补充 STAGE8A_ADMIN_MODEL.md + ADR-020 |

## Environment Constraint

- 沙箱无网络:无法安装 pg/redis 等驱动 → PostgreSQL 集成与 Redis 集成标记 **BLOCKED_BY_ENVIRONMENT**(代码 + schema + 契约测试 + 迁移 dry-run 真实执行;绝不虚构 PASS,§70/§73)。

## Chosen Implementations

| Domain | Choice | Reason |
|---|---|---|
| DB | PostgreSQL(SQL schema + migrations 文件)+ SqlDriver 接口 + PostgresStore/PostgresReadingRepository | 目标明确;驱动隔离,联网即插即用 |
| ORM | 无 ORM;参数化 SQL(经 SqlDriver) | 零依赖;显式可控;避免 magic |
| Migration | scripts/migrate-stage7-to-postgres.mjs(dry-run/validate/hash 对比;真实执行需驱动) | 幂等 + 源文件不动(§16/§18) |
| Rate limit | RateLimitStore 接口:ProcessLocal + RedisAdapterContract | 不假装 Redis(§22) |
| Cache | CacheStore 接口:ProcessLocal + AdapterContract | 版本化 key(§25) |
| Auth | 保留 Stage 7;生产 fail-fast + 文档化 | 不无证据重写(§26) |
| Backup | 文件存储 backup/restore 脚本(真实可执行)+ PG pg_dump 文档(未执行) | 数据不裸奔(§39) |
| Health | /api/health(liveness)+ readiness 字段 | 部署探针(§45) |
