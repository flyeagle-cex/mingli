# ADR-021:PostgreSQL 驱动选型(node-postgres,零 ORM)

状态:Accepted · 日期:2026-08-21 · 关联:ADR-018(生产数据库)

## 决策

PostgresSqlDriver 基于 node-postgres(pg 8.x)实现 Stage 8-A 冻结的 SqlDriver 契约;
不引入 Prisma/Drizzle/Sequelize(§5 明确禁止以 ORM 重写冻结的 repository 架构)。

## 理由

- pg 是 PostgreSQL 官方文档推荐的 Node 驱动,MIT,极度成熟;
- 参数化 SQL 直接映射 SqlDriver.query(sql,params),无抽象损耗;
- 事务语义(Pool.connect → BEGIN/COMMIT/ROLLBACK)1:1 对应;
- 既有依赖审计:仓库无任何 SQL 库,唯一新增运行时依赖即 pg(+@types/pg 为 dev);
- serverExternalPackages 保持 pg/redis 为 Node 运行时外部依赖,不进 bundle。

## 后果

- 无 ORM 迁移工具;schema 由 001_init.sql 管理(已冻结);
- 需自行维护 typed store SQL(已实现 pg-product-stores.ts,小模块);
