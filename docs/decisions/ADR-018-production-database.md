Status:accepted
Date:2026-08-16

## Context
Stage 7 文件存储需升级为生产数据库;沙箱无网络无法安装驱动。

## Decision
- 目标:PostgreSQL;无 ORM:参数化 SQL 经 SqlDriver 接口(postgres 驱动接入时零业务改动);
- Repository 抽象保留:FileSystemReadingRepository / PostgresReadingRepository 同接口;
- Schema:migrations/001_init.sql(约束/索引/级联);Reading 快照 immutable;
- 迁移:copy→validate→switch;源 JsonStore 不动;幂等 ON CONFLICT;
- 状态:集成 BLOCKED_BY_ENVIRONMENT(诚实标注);
- Alternatives:SQLite(单机,不满足多实例)、Prisma/Drizzle(需网络安装)。
