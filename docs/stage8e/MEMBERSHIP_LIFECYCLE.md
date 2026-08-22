# Membership Lifecycle(Stage 8-E)

唯一权威:memberships 表 + getPlanOfUser 推导链(数据库为真相;页面绝不自算 plan)。细节见 ADR-032。

## 生命周期路径(全部实测)

| 路径 | 行为 | 证据 |
|---|---|---|
| FREE → 购买 PRO | 履约插入 memberships(ACTIVE,source_order_id 追溯);getPlanOfUser 返回 MEMBER | 07 |
| PRO → 再购 PRO | base = max(now, 当前最新未过期 ends_at) + SKU 时长;30d+30d 链式延期 | 08 / T7 |
| 过期 PRO → FREE | 惰性:getActiveMembership 先翻 EXPIRED(status-only,不改 ends_at),再取活跃;不依赖 cron | 10 |
| 过期 PRO → 再购 PRO | 无活跃行 → start=now → 新 ACTIVE | 语义(T7 覆盖链式) |
| 并发两笔有效购买 | 用户级 advisory xact lock 串行化 → 两行会员、链式延期、确定性 | T7 |
| 同订单 replay | UNIQUE(source_order_id) + ON CONFLICT DO NOTHING → 恰 1 行 | 09(100 重放)/ T6(20 并发恢复) |

## 时间规则(§10.1)

- 全 UTC 存储;
- newEndsAt = max(now, current_latest_active_ends_at) + SKU.membershipDays × 86400s;
- duration 唯一来源 = 订单 benefit_snapshot.membershipDays(创建订单时从 purchasable_products 快照,服务端权威);
- client / query / body 一律无 duration 注入面(E9)。

## 惰性过期(§11)

- getActiveMembership:先 UPDATE memberships SET status='EXPIRED' WHERE status='ACTIVE' AND ends_at <= now()(只翻状态;ends_at 是审计事实,CHECK(ends_at>started_at) 不可破坏),再取最新活跃(status='ACTIVE' AND ends_at > now() ORDER BY ends_at DESC LIMIT 1);
- 正确性不依赖任何 cleanup/cron(允许未来加 cleanup job,但非正确性来源);
- getPlanOfUser:活跃会员 → 会员计划;否则回落到 user_plans(默认 FREE)。

## role ≠ plan(E8)

users.role 由注册时 ADMIN_EMAILS 决定,会员生命周期绝不写 role。admin 购买会员 → role='admin' + plan='MEMBER'(实测 11);会员过期只影响 plan 推导,管理权限不变。

## 退款撤销

退款撤销会员(8-D 基线):status='REVOKED' + revoked_reason,并开 MEMBERSHIP_REFUND_POLICY 人工审核行;revokeMembership 只改 status,不改 ends_at。
