# Integration Test Matrix(Stage 8-B 实测记录)

| Area | Test | 结果 | 证据 |
|---|---|---|---|
| PG connection | connect success | PASS | PostgreSQL 14.23,pg client SELECT 1 |
| PG auth | invalid credentials rejected | PASS | scram-sha-256,错误口令 28P01 |
| schema | 7 tables | PASS | information_schema 实测 |
| PK | enforced | PASS | 7 PK 实测 |
| FK | enforced | PASS | 9 FK;23503 负向 |
| UNIQUE | enforced | PASS | email/favorite/session token_hash;23505 负向 |
| CHECK | enforced | PASS | role/feedback_type/rating;23514 负向 |
| indexes | present | PASS | 5 索引 pg_indexes 实测 |
| repository | semantic parity | PASS | FileSystem==InMemory==PG(8-A 契约)+实库语义 |
| snapshot | immutable | PASS | update 不改 chart(8-A 实测;PG update 仅 3 列) |
| migration | dry-run | PASS | Summary/Validation 输出 |
| migration | real | PASS | 817 readings 单事务 0.48s |
| migration | idempotent | PASS | 重跑同计数无重复 |
| migration | orphan metadata | PASS | 15 孤儿 meta 跳过 warning |
| migration | dangling reference | PASS(致命) | feedback 6 悬空 → 回滚;修复后通过 |
| migration | source read-only | PASS | 迁移零写源;remediate 为独立 operator 工具 |
| Redis | cache get/set | BLOCKED_BY_ENVIRONMENT | 无 redis-server(代码就绪) |
| Redis | TTL | BLOCKED_BY_ENVIRONMENT | 同上 |
| Redis | delete | BLOCKED_BY_ENVIRONMENT | 同上 |
| Redis | versioned keys | 代码就绪 | namespace/version/hash 实现 + 单元级语义(见 verify-stage8b-redis.mjs) |
| Redis | rate-limit | BLOCKED_BY_ENVIRONMENT | 同上;fail-closed 经真实生产运行时实测(死 Redis → 429) |
| Redis | multi-client | BLOCKED_BY_ENVIRONMENT | 同上 |
| runtime | production infra selection | PASS | next start + DATABASE_URL → storage=postgres |
| runtime | no unsafe fallback | PASS | 生产缺 REDIS_URL → 启动失败;死 Redis → 429(不回退进程内) |
| health | DB ready | PASS | 200 ready database=ok |
| health | Redis down policy | PASS | 200 degraded:true cache=down(ADR-023) |
| backup | pg_dump | PASS | 767KB dump + sha256 manifest |
| restore | clean DB | PASS | 55433 实例往返,7 表行数一致 |
| restore | non-empty rejection | PASS | 二次恢复拒绝 |
| runtime | 5-method smoke | PASS(dev-fallback 限流;见 smoke 说明) | create 200 + PG 持久化 |
| security | secret scan | PASS | diff 无密钥 |
| regression | Stage7 + Stage8A | PASS | 全量重跑 |
