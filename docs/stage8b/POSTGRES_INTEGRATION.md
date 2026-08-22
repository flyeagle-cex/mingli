# PostgreSQL 真实集成记录(Stage 8-B.2/8-B.3/8-B.4)

## 驱动(§8-B.2,ADR-021)

- node-postgres(pg 8.x,MIT,零 ORM):PostgresSqlDriver 实现冻结 SqlDriver 契约(query/transaction);
- 参数化 SQL 唯一入口(\$1..);禁止字符串拼接;DML 行数经 RETURNING;
- Pool:max=DATABASE_POOL_MAX,connectionTimeoutMillis,idleTimeout 30s;空闲连接错误只落脱敏日志;
- 事务:BEGIN/COMMIT/ROLLBACK + finally release;close() 供 teardown;
- timestamptz 归一化为 ISO 字符串(应用层契约);JSONB 直接对象往返。

## Schema 实执行(8-B.3)

- 在真实 PG 14.23 应用 001_init.sql(12 statements,幂等两遍);
- 实测:7 表、7 PK、3 UNIQUE、9 FK、5 索引、CHECK(role/feedback_type/rating);
- 负向测试(全部被真实拒绝):email UNIQUE(23505)/ role CHECK(23514)/ sessions FK(23503)/ favorite UNIQUE(23505)/ feedback_type CHECK(23514);
- 级联实测:readings 删除 → meta/favorites/shares/feedback 清空;users 删除 → sessions/favorites 清空;
- 认证实测:pg_hba=scram-sha-256,错误口令 28P01,正确口令通过。

## Repository/Store 语义(8-B.4)

- PostgresReadingRepository:create/get/update/appendInterpretation/appendChatMessage/delete;
- 快照不可变:update 只写 updated_at/interpretation/conversation,chart/features/warnings/verification 不动;
- typed 产品存储(pg-product-stores.ts):users/sessions/reading_meta/favorites/shares/feedback;upsert=JsonStore.save 语义;
- analytics/errors 保持 JSONL(可观测事件,非产品真相;ADR-022);
- 契约等价性由 verify-stage8a(FileSystem==InMemory==MockDriver PG)与 8-B 实库语义共同保证。

## 已知差异与修正(Stage 8-A 缺陷,8-B 最小修复+回归)

1. PostgresJsonStore/PostgresReadingRepository 的 delete 以 rows.length 判断 → 实库 DELETE 返回 0 行会误报;改为 RETURNING id(一行 SQL 修复);
2. CacheStore/RateLimitStore 同步接口无法容纳 Redis → 接口异步化(Promise),ProcessLocal 同步实现包装为 async(ADR-022);
3. rowToReading 对 timestamptz 的 Date 返回值未归一化 → driver 层统一 toISOString。
