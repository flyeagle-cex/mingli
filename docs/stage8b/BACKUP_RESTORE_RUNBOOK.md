# Backup / Restore Runbook(Stage 8-B.12/8-B.13)

## 备份(真实执行)

  node scripts/backup-postgres.mjs [--database-url <url>] [--out .backups/pg]

- pg_dump 14.9(官方二进制)-Fc --no-owner --no-privileges;
- manifest(secret-free):createdAt / database(仅库名)/ schemaVersion / appVersion / dumpFile / sha256 / sizeBytes / tableCounts;
- 实测:767,486 bytes,SHA-256 记录,7 表行数入 manifest;
- 版本对齐:pg_dump 拒绝 >1 major 的服务端(实测 14.9 拒 16.14)→ 验证栈统一 PG 14.23。

## 恢复(真实执行)

  node scripts/restore-postgres.mjs <backup-dir> [--target-url <url>] [--force]

- 先校验 sha256(不匹配 → 致命,§43);
- 目标库非空 → 拒绝(§8-B.13);--force 仅限显式测试库(库名含 stage8b/test/restore 或专用故障实例 127.0.0.1:55433,§10);
- pg_restore -1(单事务);
- 实测:往返恢复 55433 实例,7 表行数全部一致,817/817 truth hash 一致;
- 二次恢复(无 --force)→ 拒绝(非空保护实测)。

## 生产流程(pg_dump 版本与服务端同 major 或更新,§8-B.12)

每日 cron:backup → sha256 校验 → 异地归档;恢复演练:专用空库 → restore → verify → 哈希比对。
