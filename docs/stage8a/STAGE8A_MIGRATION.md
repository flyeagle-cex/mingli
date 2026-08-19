# Stage 8-A Data Migration

- 工具:scripts/migrate-stage7-to-postgres.mjs(dry-run/validate/hash 对比真实执行;PG 真实写入需驱动 → BLOCKED_BY_ENVIRONMENT);
- 幂等(§16):INSERT … ON CONFLICT (id) DO NOTHING;stable id;
- 校验(§17):entity count/悬空引用(favorite/share → reading;owner → user)+ reading.chart SHA-256 样本;
- 源文件只读(§18):迁移不 move/delete/rewrite JsonStore;copy → validate → switch;
- 回滚:源 JsonStore 保留即回滚路径;PG 数据删除前先备份(见 BACKUP_RESTORE.md);
- 生产流程:备份 → schema migrate → dry-run → 执行 → validate → 双写观察 → 切换。
