# Payment Security Hardening(支付安全加固)

8-E 在 8-D(签名唯一证据 + 三层幂等)之上新增:webhook 加固、DB 限流、日志脱敏、correlation_id、审计、测试注入口门禁、秘密扫描门禁。

## Webhook 加固(POST /api/payments/webhook/alipay)

1. 大小限制:PAYMENT_WEBHOOK_MAX_BYTES(默认 65536);先看 content-length 预检,读后复核 raw.length,超限 → 413 + webhooks_oversized_total。
2. content-type 允许清单:application/x-www-form-urlencoded / text/plain(宽松兼容缺失 content-type 的网关实现);其它 → 415(不落指标,记 paymentLog)。
3. 安全解析:req.text() 失败 → 400 + webhooks_malformed_total;parseNotification 抛错 → webhooks_malformed_total + FAILED_PERMANENT(PARSE_ERROR)。
4. 签名校验不变:RSA2(verifyNotification 只依赖 ALIPAY_PUBLIC_KEY + appId);失败 → webhooks_invalid_signature_total + FAILED_PERMANENT(INVALID_SIGNATURE),绝不履约。
5. 重复:UNIQUE(provider, provider_event_id)→ webhooks_duplicate_total + DUPLICATE_EVENT 短路。
6. 未预期 provider 事件:normalizeEvent 非 PAYMENT_SUCCEEDED/CLOSED/FAILED → UNSUPPORTED_EVENT → FAILED_PERMANENT(不履约)。业务层只认归一化领域事件,不依赖支付宝原始 trade_status。
7. 响应:FAILED_RETRYABLE → 'fail'(让支付宝重试);其余(含 FAILED_PERMANENT 验签失败)→ 'success'(已记录,不再无限重试,但零履约)。

## 限流(DB-backed 固定窗口,payment_rate_limits)

| 端点/键 | 限制 | 语义 |
|---|---|---|
| checkout(per-user) | 30/min | 429 RATE_LIMITED |
| checkout(per-ip) | 60/min | 429 RATE_LIMITED |
| admin refund | 20/min per admin | 429 |
| admin recovery | 60/min per admin | 429 |
| admin refund/recover | 60/min per admin | 429 |
| admin stale | 20/min per admin | 429 |
| admin review action | 60/min per admin | 429 |
| webhook(per-ip) | 2000/min | 软观测(非阻断,见下) |

实现:consumePaymentRateLimit(key, limit, windowMs);key 经 sha256 哈希(bucket 不落 ip/email 明文);固定窗口 window_start=floor(now/windowMs);ON CONFLICT UPSERT 计数;超限或故障 → allowed:false(fail closed)。低频清理:count%100===0 时异步删除 24h 前窗口。test 环境缩放(consumePaymentRateLimitTestScaled):窗口上限 5s,limit>=20 → ×10。

能力边界(如实):单 PG 集群内多进程安全;无 Redis 级分布式/自动过期语义;Redis 可用时应替换为 RedisRateLimitStore。

Webhook 有意不做硬阻断:provider 合法重试风暴必须可到达;真正防护 = 大小限制 + RSA2 验签 + 事件幂等;超阈值仅 webhooks_burst_total + 日志告警。

## 日志脱敏(log-redaction.ts)

redactSecrets 顺序应用:私钥块(-----BEGIN [RSA|EC|OPENSSH ]PRIVATE KEY----- … END);Authorization: Bearer …;SECRET_RE(ALIPAY_PRIVATE_KEY/ALIPAY_PUBLIC_KEY/ALIPAY_APP_ID/DEEPSEEK_API_KEY/AUTH_SECRET/DATABASE_URL/REDIS_URL)=…;sk- 令牌;password/passwd/pwd=…;13-19 位卡号模式。redactObject 递归处理对象所有 string 字段。

应用点:paymentLog(所有支付结构化日志先 redactObject);审计 sanitizeReason(reason 先 redactSecrets 再 slice(0,200));reason/actor 只存 user id 不存邮箱。支付日志 JSON 单行,含 orderId/refundId/correlationId;绝不打印私钥/凭证/Authorization/原始敏感数据。

## correlation_id 贯穿

payment_orders.correlation_id 回填 = order.id(链路锚点);payment_events / refunds / payment_recovery_attempts / payment_operation_audit / manual_reviews 均带 correlation_id;orderId 贯穿 checkout→webhook→fulfillment→refund→audit(verify 检查 24)。

## 审计 + 测试注入口 + 秘密扫描

- payment_operation_audit:actor/action/target/before/after/reason/correlation;与 domain 操作同事务(recordAuditTx);独立审计失败不阻断业务。
- PAYMENT_TEST_HARNESS:仅 PAYMENT_MODE=sandbox 且 PAYMENT_TEST_HARNESS=1 时,admin recovery/refund-recover 端点接受 providerResult 注入;否则 403。生产路径绝不读取注入(config.testHarness 只在 sandbox+1 时为真)。
- 秘密扫描门禁(verify 检查 33):git diff HEAD 匹配 sk- 令牌 / AUTH_SECRET=… / ALIPAY_PRIVATE_KEY=… / BEGIN (RSA|EC) PRIVATE KEY,0 命中。