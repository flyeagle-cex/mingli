# Economic Invariants(Stage 8-E)

经济真相唯一来源:Stage 8-C credit_ledger(append-only,DB trigger 禁 UPDATE/DELETE)。本文件列出 8-E 必须保持的全部经济不变量,以及各自的数据库/服务层强制机制与实测证明。

## E1 — 一个 paid credit 订单对应最多一个 GRANT 经济履约

- 机制:credit_ledger UNIQUE(user_id, idempotency_key),GRANT 用 'payment:'+orderId;履约事务内订单行 FOR UPDATE 串行化;崩溃后重试先查既有 GRANT(金额一致则跳过,不一致 → FulfillmentConflictError → MANUAL_REVIEW)。
- 实测:T3/T4(20+20 并发恢复)→ GRANT=1;T1/T2(100 串行/100 并发重放)→ GRANT=1。

## E2 — 重复 payment event 不增加经济权益

- 机制:payment_events UNIQUE(provider, provider_event_id),ON CONFLICT DO NOTHING → 重复事件直接 DUPLICATE_EVENT 短路。
- 实测:T1 100 串行重放 → events=1、GRANT=1。

## E3 — 重复 recovery 不增加经济权益

- 机制:恢复入口行锁 + 状态守卫(FULFILLED → NOOP)+ 履约三层幂等;每次 attempt 落 payment_recovery_attempts。
- 实测:同订单二次恢复 → NOOP_ALREADY_FULFILLED,GRANT 仍 = 1。

## E4 — refund 不删除历史 GRANT

- 机制:退款只 INSERT REFUND 条目;credit_ledger 触发器 forbid_ledger_mutation 拒绝任何 UPDATE/DELETE(8-C 冻结)。
- 实测:退款后该订单 GRANT 行仍在(verify-stage8d 基线 + 8-E 回归)。

## E5 — refund 使用 append-only REFUND compensation

- 机制:REFUND 条目(负 amount,balance_after 递减);请求时补偿一次(8-D 基线),恢复路径仅在 economic_reversal_status='NOT_STARTED' 时补偿,idempotency_key 'refund:'+refundId。
- 实测:12b 故障注入(删补偿条目 + 复位 NOT_STARTED)→ 恢复后恰 1 条 REFUND。

## E6 — credit balance 永远 >= 0

- 机制:credit_accounts CHECK(balance>=0);退款前余额检查(不足 → CREDIT_INSUFFICIENT → MANUAL_REVIEW,绝不扣成负)。
- 实测:余额 50 < 300 退款 → MANUAL_REVIEW,余额保持 >= 0。

## E7 — membership order replay 不重复延长

- 机制:memberships UNIQUE(source_order_id) + ON CONFLICT DO NOTHING;同订单 100 重放/20 并发恢复 → 恰 1 行。
- 实测:09(100 重放)、T6(20 并发恢复)→ 会员行 = 1。

## E8 — role independent from plan

- 机制:会员生命周期只影响 getPlanOfUser 推导;users.role 由注册/ADMIN_EMAILS 决定,永不写入会员路径。
- 实测:admin 购买会员后 role='admin' 且 plan='MEMBER'。

## E9 — 客户端无法决定价格、credits、membership duration

- 机制:服务端目录 purchasable_products + 订单 benefit_snapshot;checkout 只接受 SKU;履约/延期读快照。
- 实测:8-D 基线(伪造 price/credits 被忽略)在 8-E 回归中保持。

## E10 — unknown provider state cannot create economic fulfillment

- 机制:只有归一化 PAYMENT_SUCCEEDED 事件或 provider 查询 SUCCESS(且金额/币种/支付 ID 校验通过)才触发履约;UNKNOWN/PENDING/UNAVAILABLE → 保留状态 + 记录。
- 实测:provider UNAVAILABLE → 订单保持 CREATED、0 GRANT、attempt 记录。

## E11 — reconciliation 不绕开 domain economic services

- 机制:reconcile dry-run 默认;--repair 仅对 AUTO_RECOVERABLE 调 POST /api/admin/payments/recovery;脚本内无任何 UPDATE balance/ends_at/INSERT grant SQL。
- 实测:reconcile --repair 后复查 clean;修复由 recovery 服务的 audit 行可见。

## E12 — admin 无权直接修改 ledger history

- 机制:credit_ledger 触发器;admin UI/API 无 set-balance/set-credits 入口;人工审核动作白名单(Refresh/Retry/Issue Refund/Mark Reviewed/Escalate)全部走 domain service。
- 实测:verify-stage8e 15(授权)+ 触发器负向测试(pg-schema-bootstrap)。
