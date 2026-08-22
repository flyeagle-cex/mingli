# Manual Review Operations(人工审核运营)

无法安全自动处理的经济异常统一进入 manual_reviews 队列;管理员动作白名单全部走正式 domain service,禁止直接改账(E12)。

## manual_reviews 表(004_payment_operations.sql §6)

| 列 | 类型/约束 | 说明 |
|---|---|---|
| id | TEXT PRIMARY KEY | mr- 前缀 UUID |
| kind | CHECK IN (ORDER, REFUND) | 审核类型 |
| order_id / refund_id | TEXT 可空 | 关联订单/退款 |
| reason_code | CHECK(10 码) | 见下 |
| severity | CHECK IN (LOW, MEDIUM, HIGH, CRITICAL) | 见映射 |
| status | CHECK IN (OPEN, REVIEWING, RESOLVED, ESCALATED) | 状态机 |
| detail | TEXT | 写入前经 sanitizeReason 脱敏 |
| correlation_id | TEXT | 链路关联 |
| created_at / updated_at | TIMESTAMPTZ | — |
| resolved_at / resolved_by | TIMESTAMPTZ / TEXT 可空 | RESOLVED/ESCALATED 时回填 |

去重唯一索引:idx_manual_reviews_open_uniq = UNIQUE (order_id, reason_code) WHERE status IN (OPEN, REVIEWING) AND order_id IS NOT NULL —— 同一订单同一原因只保留一个未关闭审核。

## reason_code 与 severity

| reason_code | severity | 实际产生路径 |
|---|---|---|
| AMOUNT_MISMATCH | HIGH | recovery(§7 Case E)+ webhook 校验矩阵 |
| CURRENCY_MISMATCH | HIGH | recovery(§7 Case F)+ webhook 校验矩阵 |
| PAYMENT_ID_CONFLICT | CRITICAL | recovery(§7 Case G)+ webhook 第二层幂等 |
| CREDIT_INSUFFICIENT | MEDIUM | requestRefund / recoverRefund(余额不足,绝不产生负余额) |
| MEMBERSHIP_REFUND_POLICY | MEDIUM | requestRefund(会员退款政策 POLICY_CONTENT_REQUIRED) |
| PARTIAL_REFUND_POLICY | MEDIUM | requestRefund(部分退款经济折算政策未定) |
| ECONOMIC_CONFLICT | CRITICAL | recoverOrder 履约冲突(FulfillmentConflictError) |
| PROVIDER_CONFLICT | CRITICAL | 已声明(schema/type/severity),当前代码路径未主动产生(预留) |
| REFUND_PROVIDER_FAILED | HIGH | 已声明,当前未主动产生(预留) |
| UNKNOWN_INCONSISTENCY | HIGH | 已声明,当前未主动产生(预留) |

状态机:OPEN → REVIEWING(管理员动作进行中)→ RESOLVED(确认已处理)/ ESCALATED(升级);ESCALATED 计入待处理仪表(open 口径含 OPEN/REVIEWING/ESCALATED)。

## 队列 API:GET /api/admin/payments/review

过滤参数(全部可选):status(OPEN/REVIEWING/RESOLVED/ESCALATED,非法值忽略)、reason(reason_code)、kind(ORDER/REFUND)、orderId;limit 上限 200。返回 { reviews:[...] },按 created_at DESC。服务端 requireAdmin。

## 详情 API:GET /api/admin/payments/review/[id]

聚合返回(键):review(审核行)、order(订单快照)、skuSnapshot(purchasable_products 版本行)、paymentEvents(最近 50 条)、ledgerEntries(credit_ledger,reference_type LIKE 'payment_%' 最近 50 条)、memberships(最近 20)、refunds(最近 20)、recoveryAttempts(最近 50)、audit(payment_operation_audit,target_id=审核 id 最近 100)。

## 动作 API:POST /api/admin/payments/review/[id]/action

| action | 内部行为 | 参数 | 后续状态迁移 |
|---|---|---|---|
| REFRESH_PROVIDER_STATUS | recoverOrder(orderId, {trigger:'MANUAL'}) | — | transition REVIEWING |
| RETRY_FULFILLMENT | recoverOrder(orderId, {trigger:'MANUAL'}) | — | transition REVIEWING |
| RETRY_REFUND_STATUS | recoverRefund(refundId) | — | transition REVIEWING |
| ISSUE_REFUND | requestRefund({orderId, adminUserId, reason, amountMinor?}) | reason 必填;amountMinor 可选(部分退款) | transition REVIEWING |
| MARK_REVIEWED | transitionManualReview({to:'RESOLVED'}) | reason 可选 | RESOLVED |
| ESCALATE | transitionManualReview({to:'ESCALATED'}) | reason 可选 | ESCALATED |

REFRESH_PROVIDER_STATUS 与 RETRY_FULFILLMENT 同调 recoverOrder(recoverOrder 内部按订单状态分派 Case A-G);区别仅语义标签。所有动作均记录 payment_operation_audit(manual_review_reviewing/resolved/escalated)。限流:admin-review-action 60/min。

## 禁止操作(页面/API 均不提供)

set-credits、set-balance、set-ends-at、raw-DB-fulfill(直接改库履约)、直接 UPDATE credit_ledger/credit_accounts/memberships、直接 INSERT grant。管理员只能经白名单动作触发 recoverOrder/recoverRefund/requestRefund/状态迁移。

## UI 页面

- /admin/payments/review:队列表格(Order/类型/原因/严重度/状态/创建时间/操作)+ 状态过滤 tab(OPEN/REVIEWING/ESCALATED/RESOLVED,带计数);服务端 requireAdmin,未登录 redirect('/login')。
- /admin/payments/review/[id]:详情 + 安全动作按钮(Refresh Provider Status / Retry Fulfillment / Retry Refund Status / Issue Refund / Mark Reviewed / Escalate)+ JSON 视图(审核信息/订单快照/skuSnapshot/paymentEvents/ledgerEntries/memberships/refunds/recoveryAttempts/audit)。页面明示不提供 set-credits/set-ends-at/直接改库入口。

## 授权契约(现有,不变)

所有 admin 路由经 requireAdmin:匿名与普通用户(role 非 admin)均返回 403 —— 未登录与无权限同为 403(verify-stage8e 检查 15 实测:匿名 403 / 普通用户 403 / admin 200)。前端隐藏按钮不等于安全,API 侧同样服务端校验。