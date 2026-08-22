# Migration Runbook(Stage 8-B.5/8-B.6)

## 流程(copy→validate→switch,§14-18)

1. dry-run:node scripts/migrate-stage7-to-postgres.mjs(校验+摘要+样本 hash;源只读);
2. 真实执行:node scripts/migrate-stage7-to-postgres.mjs --execute --database-url <url>
   单事务原子:任一步失败整体回滚(实测);幂等:ON CONFLICT DO NOTHING,重跑同计数(实测);
3. 校验:node scripts/migrate-stage7-to-postgres.mjs --verify --database-url <url>(行数+全量 truth hash);
4. 切换:部署 INFRA_MODE=postgres + DATABASE_URL;filesystem 仅作回退(生产被 fail-fast 阻止)。

## 验证结果(2026-08-21,真实执行)

- 源:20 users / 22 sessions / 817 readings / 204 meta / 3 favorites / 5 shares / 6 feedback 事件;
- dry-run PASS(15 孤儿 meta → 跳过 warning);
- 第一次真实执行:**发现 6 条 feedback 悬空(FK feedback_reading_id)→ 整体回滚(§43 致命,不是 warning)**;
- operator 修复(独立工具,非迁移):node scripts/stage8b-remediate-feedback.mjs(备份原文件 .bak-stage8b,只删悬空行);
- 第二次真实执行:PASS(0.48s 单事务;189 meta = 204-15 孤儿;feedback 0 = 6 全悬空被修复后迁移);
- 幂等重跑:同计数无重复;--verify:817/817 truth hash 一致(canonical JSON);
- 悬空 favorite/share/malformed 文件 = 致命(实测拒绝+回滚,§43/§45)。

## 故障处置表(§8-B.6 实测)

| 故障 | 行为 | 恢复 |
|---|---|---|
| DB 不可达 | ECONNREFUSED 上抛,不静默降级 | 修复连接后重跑(幂等) |
| 认证失败 | 28P01(scram) | 修正凭据 |
| 事务中途失败 | 整体 ROLLBACK,无部分写入(实测) | 修复后重跑 |
| duplicate 冲突 | 23505 | 幂等重跑跳过(ON CONFLICT) |
| 无效 FK | 23503 | 源数据修复 |
| malformed 源文件 | 致命(不静默跳过,§43) | 修复文件后重跑 |
| 悬空引用(favorite/share/feedback) | 致命 | remediate 工具或源修复 |
| 部分已迁移状态 | 幂等重跑收敛(实测) | 直接重跑 |

## 原子性边界(§8-B.6 文档化)

整个迁移 = 单事务;边界 = 全部 7 类实体。要么全部成功,要么全部回滚。
817 readings 实测 0.5s 内完成;更大数据量可改为分批事务(需重新冻结边界,当前未启用)。
