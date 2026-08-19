# Stage 8-A PostgreSQL

- Schema:apps/web/src/server/db/migrations/001_init.sql(users/sessions/readings/reading_meta/favorites/shares/feedback);
- 约束:UNIQUE(user email、session token_hash、favorite(user_id,reading_id))、FK ON DELETE CASCADE、NOT NULL、CHECK(role/feedback_type/rating);
- 索引:meta(owner,created DESC)/favorites(user)/shares(reading)/feedback(reading)/sessions(token_hash);
- Reading 快照 immutable(§12):update 仅 updated_at/interpretation/conversation;chart/features/版本字段只写一次;
- 版本字段(§13):engine/schema/skill/knowledge version + version_audit JSONB 完整保留;
- 驱动:SqlDriver(参数化 SQL,禁拼接);接入步骤:cnpm i pg → setSqlDriver(new PgSqlDriver(pool)) → migration → 迁移脚本 --target=postgres;
- 事务(§57):删除/级联经 FK CASCADE;多实体操作用 driver.transaction(契约提供);
- 连接安全(§51):driver 由启动层注入单例 pool;禁止每请求新建。
