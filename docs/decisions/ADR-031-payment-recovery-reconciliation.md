# ADR-031 — Payment Recovery & Reconciliation Architecture

- 状态:已接受(Accepted)
- 日期:Stage 8-E
- 范围:payments/recovery.ts、scripts/reconcile-payments.mjs、payment_recovery_attempts、manual_reviews

## Context

Stage 8-D 已证明「可信支付事件 → 恰好一次履约」。但生产长期运行会出现:webhook 丢失、应用 crash(PAID 后未履约)、履约事务中断(FULFILLING 悬挂)、对账发现的本地/provider 不一致。8-E 需要一套统一的恢复与对账架构,且不得破坏 8-D 三层幂等(providerEventId / providerPaymentId / Ledger GRANT idempotency_key)。

## Decision

1. **唯一恢复入口 PaymentRecoveryService(recovery.ts)**,处理 §7 Case A-G:
   - FULFILLED/终态 → NOOP(记录 attempt,绝不再动经济);
   - PAID/FULFILLING → 直接续履约(Case B/C;本地 PAID 即 provider 已确认);
   - CREATED/PENDING_PAYMENT → provider 查询:SUCCESS → 校验矩阵 → PAID → 履约;FAILED/CLOSED → 终态;PENDING/UNKNOWN/UNAVAILABLE → **保留本地状态 + 记录 operational issue(provider 不可用 ≠ 支付失败,§28)**;
   - 金额/币种不符、支付 ID 冲突 → fail closed + MANUAL_REVIEW(绝不「选一个」)。
2. **并发安全靠 PostgreSQL 而非内存标志**:订单行 FOR UPDATE 串行化同订单的所有恢复;履约本身沿用 8-D 三层幂等;会员延期另有用户级 pg_advisory_xact_lock。实测 20 并发 → 1 履约 + 19 no-op。
3. **履约两阶段化**:PAID → FULFILLING(短事务)→ 经济效果 → FULFILLED(单事务)。crash 后恢复入口即 FULFILLING;既有 GRANT 存在且金额一致 → 跳过授信(E1/E3);不一致 → FulfillmentConflictError → MANUAL_REVIEW。
4. **对账只读优先、修复复用正式服务**:reconcile dry-run 默认;分类 AUTO_RECOVERABLE / MANUAL_REVIEW_REQUIRED / INFORMATIONAL;repair 只对 AUTO_RECOVERABLE 调 POST /api/admin/payments/recovery(需 admin 会话),**禁止对账直接 UPDATE balance / ends_at / INSERT grant(§17)**。
5. **stale 阈值全部可配置**(PAYMENT_PENDING_STALE_MINUTES 等),不硬编码业务值。

## Alternatives

- 定时任务独占恢复(无并发保护)→ 拒绝:多 worker/手工触发并存时竞态。
- 对账脚本直接修 SQL → 拒绝:绕开 domain service,破坏审计与经济不变量(§36 E11)。
- provider 查询失败即改 FAILED → 拒绝:provider 不可用 ≠ 支付失败(§28),会把真实已付款改成失败。
- 恢复时乐观 if(order.fulfilled) 检查 → 拒绝:非原子,并发下会双履约。

## Tradeoffs

- provider 查询在事务外执行(HTTP 不持锁),查询结果应用到状态时重新加锁复核(状态可能已变 → NOOP)。代价:查询结果可能与复核瞬间有偏差,由重试/对账兜底。
- 每次恢复都落 payment_recovery_attempts(存储开销换可审计性)。

## Failure Behavior

- provider 不可用 → 保留状态 + attempt 记录;对账 R11 提示 stale。
- 经济冲突(既有 GRANT 不一致)→ MANUAL_REVIEW + 订单 MANUAL_REVIEW 状态,绝不自动覆盖。

## Economic Invariants

E1(一单一 GRANT)、E2/E3(重放/恢复不重复授信)、E10(未知 provider 状态不产生经济效果)、E11(对账不走捷径)全部依赖本架构;见 docs/stage8e/ECONOMIC_INVARIANTS.md。
