# Stage 8-C Architecture — Commercialization & Usage Economy

## 分层(商业层 ≠ 真相层,§2)

  HTTP Route(interpret/chat ×5 methods)
    → checkRateLimit(§77 既有限流不变)
    → runMetered(计量包装:reserve → 既有管线 → confirm/release)
         ├─ reserveUsage:Entitlement(plan)→ Quota(UTC 日)→ Credits(同事务 ledger debit)
         ├─ 既有 AI 管线(interpretReading/chatWithReading;observer 捕获真实 token usage)
         └─ confirmUsage / releaseUsage(补偿退款)
  Economy services(server/economy/):types / pricing / cost-registry / credit-service / credit-service-tx / usage-service / metering
  PostgreSQL:plans / user_plans / credit_accounts(投影)/ credit_ledger(经济真相,trigger 不可变)/ usage_records(状态机)/ pricing_versions / model_cost_versions

## 关键不变量

- ledger 只 INSERT(DB trigger 禁止 UPDATE/DELETE;错误=补偿条目,§20);
- 余额=ledger 投影,reconcile 校验一致(实测 0 差异,§21);
- 状态机 RESERVED→CONFIRMED/RELEASED/FAILED,无回跳(§24);
- (user_id, idempotency_key) UNIQUE ×2(usage + ledger scope,§39);
- 并发:SELECT FOR UPDATE + CHECK(balance>=0);实测 20 并发恰好 5 成功、无负余额(§41/§42);
- 用户价=产品定价(versioned);模型成本=内部核算(CONFIG_REQUIRED,§28/§31);

## 计量集成边界(§106/§107 允许的唯一 Truth 层修改)

- packages/interpretation-core:provider.ts(ProviderUsage/addProviderUsage)、method-registry.ts(usage 透传类型)、
  5× interpretation.ts / 5× chat.ts(跨 provider 调用累计 usage)、5× method-runtime.ts(透传)、lifecycle.ts(成功/一致性失败事件携带 usage);
- 全部 additive;interpret 成功事件实测携带 {promptTokens:5810, completionTokens:3106} 等真实 DeepSeek 用量;
- 回归:46 脚本全量链验证行为不变。
