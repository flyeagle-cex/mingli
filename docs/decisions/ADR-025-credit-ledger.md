# ADR-025:Credit Ledger 语义
状态:Accepted · 2026-08-22 · Stage 8-C

- ledger=经济真相(不可变;DB trigger 禁 UPDATE/DELETE);余额=投影,可 reconcile(§18-§21);
- 修正=补偿条目(REFUND/ADJUSTMENT);Admin 亦不可删(§52);
- 隐私删除 vs 经济审计:ledger/usage 不 FK 级联;用户删除=anonymize(§70);
- 整数单位;余额变化与 ledger 同事务 + FOR UPDATE(§17/§22)。