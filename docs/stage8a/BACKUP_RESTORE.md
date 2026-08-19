# Backup / Restore

## 文件存储(当前,真实可执行)
- 备份:node scripts/backup-stage7-data.mjs [--out .backups] → 时间戳目录 + manifest.json;
- 恢复:node scripts/restore-stage7-data.mjs <backup-dir>(manifest 校验;目标非空拒绝覆盖);
- 验证:恢复后运行 verify-stage7。

## PostgreSQL(上线后)
- 备份:pg_dump -Fc fate > backup-YYYYMMDD.dump(每日 cron);
- 恢复:pg_restore -d fate --clean backup.dump;
- 验证:恢复后跑 schema 校验 + verify-stage7;
- **状态:PG 备份/恢复 NOT EXECUTED(BLOCKED_BY_ENVIRONMENT),未虚构 PASS(§41)**。
