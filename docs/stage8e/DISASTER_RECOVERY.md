# Disaster Recovery(灾难恢复)

支付运营层(8-E 新增表)纳入既有 8-B 备份/恢复链路;恢复以 append-only 经济账与幂等约束为安全边界。

## 备份(scripts/backup-postgres.mjs)

- pg_dump 自定义格式:pg_dump -Fc --no-owner --no-privileges(工具 tools/pgdump-tools 内官方 pg_dump.exe)。
- manifest.json:{createdAt, database(仅库名,不落 credential/完整 URL), schemaVersion, appVersion, dumpCommandCategory, dumpFile, sha256, sizeBytes, tableCounts(按 pg_stat_user_tables.n_live_tup)}。
- 输出目录 .backups/pg/fate-pg-<timestamp>/,并写 .latest.txt。

注:manifest 的 schemaVersion='001_init.sql(v1)'、appVersion='stage8b-real-production-services' 为 8-B 遗留标签;pg_dump 实际导出全库(含 004 表),恢复校验(verify 检查 29)按 10 张 8-E 相关表逐表比对。

## 恢复(scripts/restore-postgres.mjs)

1. 先校验 manifest.sha256 与 dump 文件一致,否则 FATAL 退出。
2. 目标库安全断言:必须是显式测试库 —— 库名含 stage8b/test/restore,或专用故障实例 127.0.0.1:55433 的 postgres 库;--force 也不得绕过库名断言。
3. 目标库非空且未 --force → 拒绝;--force 且测试库 → DROP SCHEMA public CASCADE; CREATE SCHEMA public 后 pg_restore -1(单事务)。
4. 恢复后比对 manifest.tableCounts(行数;详情以 verify 全量 hash 为准)。

## 恢复校验(verify-stage8e 检查 29)

双侧(主库 TEST_DB_URL vs 恢复库 RESTORE_DB_URL)逐表规范化(canonicalize)后 sha256 比对,覆盖 10 表:payment_orders、payment_events、credit_ledger、memberships、refunds、payment_operation_audit、payment_recovery_attempts、manual_reviews、payment_metrics、payment_rate_limits。

## RPO / RTO(如实)

- 恢复流程为人工 runbook(backup → sha256 校验 → restore → 行数/hash 比对);无自动化 DR 调度器 → 定时备份/自动恢复 BLOCKED_BY_ENVIRONMENT。
- RPO 取决于备份频率(当前手动);RTO 取决于 pg_restore 单事务耗时 + 校验时间。

## 恢复后顺序

1. schema bootstrap 幂等重跑(004 全部语句可重复执行;ALTER ... IF NOT EXISTS / CREATE TABLE IF NOT EXISTS)。
2. 先跑 reconcile dry-run(node scripts/reconcile-payments.mjs)确认数据一致,只读不改。
3. 再按需 --repair(仅对 AUTO_RECOVERABLE 项,走正式恢复服务)。
4. 复查 dry-run 至 0 问题。

## append-only 账本不可变

credit_ledger 由触发器 forbid_ledger_mutation 拒绝任何 UPDATE/DELETE(8-C 冻结);备份/恢复/对账/人工审核均不得绕过该触发器。审计( payment_operation_audit )只是审计,不是经济真相;恢复后以 credit_ledger 哈希为准。