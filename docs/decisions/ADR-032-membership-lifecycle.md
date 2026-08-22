# ADR-032 — Membership Lifecycle & Expiration Authority

- 状态:已接受(Accepted)
- 日期:Stage 8-E
- 范围:payments/memberships.ts、payments/fulfillment.ts(activateMembershipTx)、economy/usage-service.ts(getPlanOfUser)

## Context

8-D 建立固定期会员:UNIQUE(source_order_id) 保证一单一权益;延期公式 max(now, 现有 ends_at) + SKU 时长;惰性过期(getActiveMembership 读取时翻状态,getPlanOfUser 会员优先)。8-E 必须把并发延期与过期权威做成显式不变量,而不是依赖页面计算。

## Decision

1. **唯一权威 = 数据库 memberships 表 + getPlanOfUser 推导链**:页面/路由一律经 getPlanOfUser(userId) 获取计划;禁止任何页面自行计算 plan 状态。
2. **并发延期串行化**:activateMembershipTx 在读取最新 ends_at 前执行 pg_advisory_xact_lock(hashtextextended('membership:' 或 userId, 0)) —— 两个不同合法订单并发时第二个必然读到第一个的新 ends_at(T7 实测:链式延期 30d + 30d,确定性);同一订单 replay 由 UNIQUE(source_order_id) + ON CONFLICT DO NOTHING 兜底(E7)。
3. **惰性过期是正确性来源,cleanup 只是卫生**:getActiveMembership 先 UPDATE status='EXPIRED' WHERE status='ACTIVE' AND ends_at <= now()(只翻状态,不改 ends_at —— ends_at 是审计事实,且 CHECK(ends_at>started_at) 不得破坏),再取最新活跃。**正确性不依赖任何 cron**。允许未来增加 cleanup job,但 correctness MUST NOT depend on it。
4. **role ≠ plan(E8)**:会员过期只改变 plan 推导结果;users.role 永不被会员生命周期触碰(admin 购买会员后 role 仍 admin,实测)。
5. **时长只来自服务端 SKU 快照**(order.benefit_snapshot.membershipDays);client/query/body 一律不可注入(§10.1)。
6. 存储全 UTC(8-C/8-D 已如此);延期单位天(整数天 × 86400 秒)。

## Alternatives

- 每天 cron 统一过期 → 拒绝:窗口期内过期用户仍享会员,且引入调度依赖(本环境调度器 BLOCKED_BY_ENVIRONMENT)。
- 续费从 started_at 起算(fixed window)→ 拒绝:会吞掉未用完的会员期,违反 max(now, ends_at) 续费语义与 8-D 已验基线。
- 应用层锁/内存互斥 → 拒绝:多进程不安全;PG advisory lock 是数据库级串行化,与事务同生命周期。

## Tradeoffs

- advisory xact lock 是单库锁(按 user 粒度);跨库分片场景需换锁锚点 —— 本项目单 PG 实例,可接受。

## Failure Behavior

- 履约事务崩溃:整个 txn 回滚,无半条会员行;恢复重跑(订单仍 FULFILLING)→ 重新插入,ON CONFLICT 防重。
- 会员被撤销(refund)后再次购买:新订单 = 新 source_order_id = 新行,正常。

## Economic Invariants

E7(同订单 replay 不重复延期)、E8(role≠plan)、E9(客户端不能决定时长)由本 ADR 保证。
