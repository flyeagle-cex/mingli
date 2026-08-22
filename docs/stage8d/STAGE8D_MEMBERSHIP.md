# Membership(§26/§48-§52)

- 固定期;memberships 表每笔订单一行(UNIQUE source_order_id,§44),started_at/ends_at 可追溯;
- 延期策略(§49):start = max(now, 最新活跃会员 ends_at);实测 30d+30d → 新 ends_at = 原 + 30d;
- 过期:getPlanOfUser 侧惰性翻转 + now >= ends_at 判定(§51,不依赖定时任务);实测过期后计划回落 FREE;
- 计划推导:活跃会员 → MEMBER(§50);role ≠ plan 保持(§26);
- 退款:撤销会员 + 经济补偿(复杂场景 MANUAL_REVIEW,§59)。
