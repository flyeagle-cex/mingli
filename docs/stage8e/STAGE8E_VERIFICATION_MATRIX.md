# Stage 8-E Verification Matrix(验收矩阵)

全部要求 → scripts/verify-stage8e.mjs 检查号(实际检查名)→ 文档。检查名与编号以 verify-stage8e.mjs 为准。

## 16 项成功标准(§63)→ 检查簇

| # | 成功标准 | verify-stage8e 检查 | 文档 |
|---|---|---|---|
| 1 | schema/迁移 004 完整 | 01a(5 新表)/01b(correlation_id)/01c(幂等唯一索引)/01d(status CHECK) | ECONOMIC_INVARIANTS |
| 2 | 恢复快乐路径 + crash-after-PAID | 02 / 04 | PAYMENT_RECOVERY_ARCHITECTURE |
| 3 | lost-webhook 恢复(Case A) | 03 | PAYMENT_RECOVERY_ARCHITECTURE |
| 4 | 恰好一次履约(重放/并发) | 05 / 06 / T4 / 21(T1)/ 22(T2) | ECONOMIC_INVARIANTS E1-E3 |
| 5 | provider 不可用语义 | 28 | PAYMENT_RECOVERY_ARCHITECTURE §28 |
| 6 | 会员生命周期 | 07 / 08 / 09 / 10 / 11 / T6 / T7 | MEMBERSHIP_LIFECYCLE / ADR-032 |
| 7 | 退款状态机 + crash 恢复 | 12 / 12b | REFUND_LIFECYCLE / ADR-033 |
| 8 | 退款幂等 + 并发 | 13 / T5 | REFUND_LIFECYCLE |
| 9 | 余额不足 → MANUAL_REVIEW | 14 | REFUND_LIFECYCLE / E6 |
| 10 | 对账检测 + 修复 | 17 / 18 | PAYMENT_RECONCILIATION |
| 11 | 人工审核队列/详情 | 16 | MANUAL_REVIEW_OPERATIONS |
| 12 | admin 授权 | 15 | MANUAL_REVIEW_OPERATIONS(授权契约) |
| 13 | 审计 + correlation | 23 / 24 | PAYMENT_SECURITY_HARDENING |
| 14 | 脱敏 + webhook 加固 | 25a / 25b / 26 / 27 | PAYMENT_SECURITY_HARDENING |
| 15 | 备份/恢复哈希一致 | 29 | DISASTER_RECOVERY |
| 16 | 回归 + 静态门禁 | 30 / 31 / 32 / 33 | 见下 |

## 安全测试(§43)

| 检查 | 内容 |
|---|---|
| 15 | admin auth:匿名 403 / 普通用户 403 / admin 200 |
| 25a / 25b | 日志/审计脱敏(单元 + 集成) |
| 26 | 超大 webhook → 413 |
| 27 | 伪造签名 webhook → INVALID_SIGNATURE 事件 + 0 新增履约 |
| 33 | secret scan 0 命中 |

## 并发测试 T1-T7(§44)

| 测试 | 检查 | 内容 |
|---|---|---|
| T1 | 21 | 100 串行 webhook 重放 → 1 事件 + 1 GRANT |
| T2 | 22 | 100 并发 webhook 重放 → 1 事件 + 1 GRANT |
| T3 | 06 | 20 并发 recovery → 恰 1 GRANT(19 no-op) |
| T4 | T4 | 20 并发履约重试(FULFILLING)→ 恰 1 GRANT |
| T5 | T5 | 20 并发同退款 → 恰 1 退款行 + 恰 1 经济效果 |
| T6 | T6 | 同订单 20 并发会员恢复 → 会员恰 1 条 |
| T7 | T7 | 两笔合法会员订单并发 → 都保留 + 确定性链式延期 |

## 崩溃测试 Case A-D(§45)

| Case | 检查 | 场景 |
|---|---|---|
| A(lost webhook) | 03 | provider SUCCESS override → PAID → 履约 |
| B(crash after PAID) | 02 / 04 | PAID 故障注入 → recovery → FULFILLED;二次恢复 NOOP |
| C(FULFILLING 悬挂) | T4 | FULFILLING 故障注入 → 续履约 |
| D(provider 不可用) | 28 | 无凭证 → PROVIDER_UNAVAILABLE,状态保留 |

## 对账夹具(§46)/ 备份恢复(§47)/ 回归(§48)/ 静态门禁(§49)

| 分组 | 检查 | 内容 |
|---|---|---|
| 对账 | 17 / 18 | dry-run 检出 PAID_NOT_FULFILLED(exit 1);--repair 走 recovery → 修复;复查 exit 0 |
| 备份恢复 | 29 | 10 表双侧 sha256 一致 |
| 回归 | 30 / 31 | Stage 8-C 回归 / Stage 8-D 回归 |
| 静态门禁 | 32 / 33 | lint/typecheck/build 0;secret scan 0 |

## 恰好一次证明项(§57)

| 不变量 | 检查 | 机制 |
|---|---|---|
| E1 一单一 GRANT | 02/03/05 | UNIQUE(user_id, idempotency_key) + 行锁 + 既有 GRANT 校验 |
| E2 重复事件不重复授信 | 21/22 | UNIQUE(provider, provider_event_id) |
| E3 重复恢复不重复授信 | 05/06 | 行锁 + 状态守卫 + 三层幂等 |
| E4/E5 退款不删 GRANT、append REFUND | 12/12b/13 | append-only trigger + REFUND 条目 |
| E6 余额 >= 0 | 14 | CHECK + 余额不足 MANUAL_REVIEW |
| E7 会员 replay 不重复延期 | 09/T6 | UNIQUE(source_order_id) |

## 如实标注(§59/§60)

| 标签 | verify-stage8e 记录 | 说明 |
|---|---|---|
| BLOCKED_BY_EXTERNAL_CREDENTIAL | Provider Sandbox E2E | 无支付宝沙箱商户凭证(createCheckout/query/refund/真实 notify) |
| NOT_RUN | Provider Live | 无 live 凭证/无生产回调/无执行授权 |
| BLOCKED_BY_ENVIRONMENT | Redis + 调度器 | 无 redis-server → DB 限流;生产调度器(定时 reconcile)未部署 |
| POLICY_CONTENT_REQUIRED | 退款政策 + SKU 定价 | 退款窗口/折算/拒付未提供;SKU 价格 CONFIGURABLE_PLACEHOLDER |