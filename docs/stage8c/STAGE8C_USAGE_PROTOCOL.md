# Usage Reservation Protocol(Stage 8-C.6/8-C.7/8-C.9/8-C.10,ADR-026)

## 协议(§23)

  REQUEST → 校验/auth/限流(§44 失败零扣费)
    → reserveUsage(事务):幂等检查 → quota(免费)或 credit(同事务 debit+ledger)→ INSERT RESERVED
    → 调用既有 AI 管线(observer 捕获 usage)
    → 成功:confirmUsage(RESERVED→CONFIRMED;写 model/tokens/cost)
    → 失败:releaseUsage(RESERVED→RELEASED;credits 补偿退款,同事务)

## 状态机(§24)

  RESERVED → CONFIRMED;RESERVED → RELEASED;RESERVED → FAILED;无回跳;
  幂等重放:同 key CONFIRMED → 返回既有结果(不重跑模型、不二次扣费);RESERVED → 409 USAGE_IN_PROGRESS。

## 故障语义(§43-§47)

- 前置失败(validation/auth/rate limit)= NO CHARGE(实测);
- AI 失败/provider 超时 → release + 补偿退款(实测:无-key 服务器 interpret 500 → RELEASED + REFUND + 余额复原);
- 失败释放不吞免费额度(quota 计数排除 RELEASED/FAILED,实测);
- 崩溃恢复:stale RESERVED(>30min)→ reconcile --execute 回收(§48)。

## 产品计量

- READING_STANDARD = interpret;CHAT_FOLLOWUP = chat;create/history/favorite/share 零成本(§37 实测)。
