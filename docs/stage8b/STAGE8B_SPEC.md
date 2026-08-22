# Stage 8-B Spec — Real Production Services Integration

Date:2026-08-21 · Branch:stage8b-real-production-services · Base:stage8a-production-hardening(1fce7b5)

## 目标

将 Stage 8-A 的生产基础设施抽象接入真实 PostgreSQL + Redis,并以真实迁移/持久化/缓存/限流/备份/恢复/多实例语义验证。

## 环境契约(§8-B.1,冻结)

| 变量 | 说明 | 生产缺省行为 |
|---|---|---|
| INFRA_MODE | auto / postgres / filesystem | auto:有 DATABASE_URL 即 postgres |
| DATABASE_URL | PG 连接串(只经 SqlDriver 参数化使用) | 缺失 → 启动失败(fail-fast) |
| DATABASE_SSL | TLS(生产默认 true) | — |
| DATABASE_POOL_MAX | 连接池上限(1-50,默认 10) | — |
| DATABASE_CONNECT_TIMEOUT_MS | 连接超时(默认 5000) | — |
| REDIS_URL | Redis 连接串 | 缺失 → 启动失败(fail-fast) |
| REDIS_CONNECT_TIMEOUT_MS / REDIS_COMMAND_TIMEOUT_MS | 连接/命令超时 | — |

- 生产禁止静默回退(§8-B.10):assertProductionInfrastructure() 启动时校验;
- 开发/测试允许显式回退(Stage 8-A 政策):filesystem + ProcessLocal,日志注明;
- .env.example 只含占位值(§13:禁止提交真实密钥)。

## 运行时接线(§8-B.10)

instrumentation.register() → 生产 fail-fast(env.ts,edge-safe);
initInfrastructure()(幂等,Node-only 模块 stores.ts/reading-repo-factory.ts 首次加载时执行):
  postgres → setSqlDriver(PostgresSqlDriver pool) + setStorageBackend('postgres');
  REDIS_URL → RedisCacheStore / RedisRateLimitStore;无 → ProcessLocal(仅 dev/test)。

## 本沙箱验证环境的真实服务

- PostgreSQL 14.23(官方 Windows x64 二进制,@embedded-postgres/windows-x64@14.23.0-beta.17 分发;initdb/postgres.exe 真实执行;路径 ASCII 化规避 Windows 编码缺陷);
- pg_dump/pg_restore 14.9(官方二进制,pg-dump-restore-nodejs 分发;与服务端 14.23 对齐);
- 认证:pg_hba = scram-sha-256(错误口令 28P01);
- 实例:main=127.0.0.1:5432(db=postgres);failure=127.0.0.1:55433(故障注入/恢复目标);
- 沙箱约束:checkpoint 信号被阻 → checkpoint_timeout=3600/max_wal_size=100GB/fsync=off(仅测试);ConstrainedLanguage 下 CREATE DATABASE 不可用 → 直接用 initdb 自带的 postgres 库;
- Redis:沙箱无 redis-server 且非 npm 下载通道全阻 → 真实 Redis 集成 BLOCKED_BY_ENVIRONMENT(代码/契约/故障策略就绪;用户本机步骤见 REDIS_INTEGRATION.md)。

## 测试入口

  node scripts/pg-schema-bootstrap.mjs
  node scripts/migrate-stage7-to-postgres.mjs [--execute|--verify]
  node scripts/stage8b-multi-client.mjs writer|reader|verify
  node scripts/backup-postgres.mjs
  node scripts/restore-postgres.mjs <dir> [--force]
  node scripts/stage8b-failure-tests.mjs
  node scripts/verify-stage8b.mjs

## 关键纪律

- Truth 不变(§11):canonical JSON hash 比对,不降标准;
- 源只读(§18):迁移绝不写 Stage 7 源;operator 修复为独立工具;
- Redis key 纪律(§12):namespaced+versioned+env-aware;身份数据先 SHA-256;
- 缓存 ≠ 真相(§31);限流 ≠ 认证(§32);DB = Source of Truth(§30,无双写);
- 无新云账户/无支付/无新 Method/平台核心零修改(§39/§40/§2)。
