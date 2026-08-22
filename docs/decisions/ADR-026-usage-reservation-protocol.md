# ADR-026:Usage Reservation Protocol
状态:Accepted · 2026-08-22 · Stage 8-C

- RESERVED→CONFIRMED/RELEASED/FAILED,无回跳(§24);
- 消费顺序:免费额度→credits;一次调用一个 unit(§26/§27);
- 幂等:(user_id, idempotency_key) UNIQUE;重放返回既有状态,不二次扣费(§38-§40);
- 失败:AI/provider 失败 → release + 补偿退款;前置失败零扣费(§43-§46);
- 崩溃恢复:stale RESERVED 由 reconcile 回收(§48)。