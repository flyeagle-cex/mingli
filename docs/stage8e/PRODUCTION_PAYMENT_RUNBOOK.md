# Production Payment Runbook(生产支付运维手册)

所有过程走真实端点/脚本与正式 domain service;禁止直接改库。

## 检查卡住订单

GET /api/admin/payments/order?id=<orderId> → 返回订单经济元数据(id/userId/sku/displayName/amountMinor/currency/status/provider/providerPaymentId/createdAt/paidAt/fulfilledAt/refundedAt)。

## 查询 provider 状态 / 恢复订单

POST /api/admin/payments/recovery {orderId} → recoverOrder(trigger=ADMIN);返回 {outcome, detail}。outcome ∈ NOOP_ALREADY_FULFILLED / NOOP_TERMINAL / FULFILLED / MANUAL_REVIEW / PROVIDER_UNAVAILABLE / PROVIDER_PENDING / PAYMENT_FAILED / ERROR。stale 扫描:POST /api/admin/payments/stale(可选 staleMinutes)。

## 对账

node scripts/reconcile-payments.mjs [--database-url <url>] [--base http://127.0.0.1:3199] [--stale-hours 24] [--fulfilling-stale-minutes 10] [--review-stuck-days 7] [--repair]。
- 输出:CODE | severity | classification | order | user | provider | action(每行 ISSUE);SUMMARY 行 issues/auto/manual/informational/mode。
- 退出码:0=无问题;1=存在问题;2=--repair 缺 admin 会话。
- dry-run 默认(绝不改数据);--repair 仅对 AUTO_RECOVERABLE 调 POST /api/admin/payments/recovery。

## 恢复已支付未履约订单

node scripts/reconcile-payments.mjs --repair(设置 PAYMENT_RECONCILE_ADMIN_SESSION='fp_session=...' 或 PAYMENT_RECONCILE_ADMIN_EMAIL + PAYMENT_RECONCILE_ADMIN_PASSWORD),或直接 POST /api/admin/payments/recovery {orderId}。两者同走 PaymentRecoveryService。

## 检查经济账

credit_ledger:SQL 查询(如 SELECT * FROM credit_ledger WHERE reference_id=<orderId> AND reference_type='payment_order'),或管理员人工审核详情(GET /api/admin/payments/review/[id] 聚合 ledgerEntries)。经济真相唯一来源 = credit_ledger。

## 检查会员 / 退款 / 事件

- 会员:memberships 表(user_id / source_order_id / status / ends_at);getActiveMembership 惰性过期。
- 退款:POST /api/admin/payments/refund {orderId, reason, amountMinor?}(Idempotency-Key 可选);退款状态恢复 POST /api/admin/payments/refund/recover {refundId}。
- 支付事件:payment_events 表(processing_status ∈ RECEIVED/VERIFIED/PROCESSING/PROCESSED/FAILED_RETRYABLE/FAILED_PERMANENT;signature_status;error_code)。

## 处理人工审核

/admin/payments/review 队列 UI + 详情页动作(REFRESH_PROVIDER_STATUS / RETRY_FULFILLMENT / RETRY_REFUND_STATUS / ISSUE_REFUND / MARK_REVIEWED / ESCALATE),或 POST /api/admin/payments/review/[id]/action(同六动作)。

## 轮换 provider 凭证

替换 PEM 文件(ALIPAY_PRIVATE_KEY_FILE / ALIPAY_PUBLIC_KEY_FILE)或 ALIPAY_* 变量 → 重启服务 → 以已知 notify 重放验证验签仍通过(verifyNotification 只依赖支付宝公钥);同步更新 .env/.secrets(绝不入库/git/日志)。

## 安全关闭结账

PAYMENT_ENABLED=false → 新 checkout 返回 PAYMENT_DISABLED;webhook 仍处理(已付款订单必须履约,关闭只影响新订单 —— 有意设计)。

## 响应 provider 故障

恢复查询超时/凭证缺失 → PROVIDER_UNAVAILABLE,订单状态保留(不可用不等于失败);对账 R11 提示 stale;绝不要把未知/不可用状态标成 FAILED。

## 响应 webhook 失败

查 payment_events.processing_status:FAILED_RETRYABLE → 返回 'fail' 让支付宝重试;FAILED_PERMANENT(验签失败/金额币种不符/未预期事件)→ 已记录不重试,人工核对;重试语义 = 事件/支付/履约三层幂等保证重复安全。

## 恢复数据库

node scripts/backup-postgres.mjs(pg_dump -Fc custom format + sha256 manifest + tableCounts)→ node scripts/restore-postgres.mjs <backup-dir> --force(--force 仅限测试实例 127.0.0.1:55433 的 postgres 库或库名含 stage8b/test/restore;恢复前 sha256 校验)。

## 明确禁止

- 直接 SQL UPDATE credit_ledger / credit_accounts(balance)/ memberships(ends_at);
- 直接 INSERT grant;
- 以 DB 变更把订单标成 PAID/FULFILLED(mark-paid by DB mutation);
- 对账脚本内任何直接 UPDATE balance/ends_at / INSERT grant(E11)。

每一条恢复/退款/审核都必须经 domain service(admin API / reconcile --repair / 审核动作),审计行可追溯。