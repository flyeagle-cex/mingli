# Credit Wallet & Immutable Ledger(Stage 8-C.4/8-C.5,ADR-025)

## 语义

- Credit = 平台内部使用单位(整数,非货币/非 token,§16/§17);
- credit_accounts = 投影(balance/reserved;CHECK balance>=0);
- credit_ledger = 经济真相:entry_type ∈ GRANT/USAGE/REFUND/ADJUSTMENT/EXPIRATION/SEED;amount 有符号(≠0);balance_after;reason;reference;idempotency_key;actor 审计;
- 不可变:DB trigger 禁止 UPDATE/DELETE(实测 P0001);修正=补偿条目(§20);
- 余额变化与 ledger 同事务(SELECT FOR UPDATE;§22)。

## 操作

- grantCredits(admin,actor 审计,理由必填);debit/refund 仅事务内(usage 协议用);
- 匿名无钱包(credit_accounts.user_id 是 users FK);
- 隐私删除 vs 经济审计:credit_ledger/usage_records 不建 FK 级联(用户删除流程应 anonymize,不删账本,§70)。

## 实测(verify-stage8c,真实 PG)

grant 10 → balance 10 → usage -2×5 → 0 → 拒绝(402);REFUND +5 → 复原;reconcile:余额=ledger 投影 0 差异、无负余额、无重复幂等、usage↔ledger 引用一致。
