# Stage 8-C Test Report

## verify-stage8c(真实 PostgreSQL + 真实 HTTP 运行时):PASS 22 / FAIL 0 / BLOCKED 0

覆盖:8-C 表/约束/索引;ledger 矩阵(grant 10→balance 10→usage 5×2→0→402);并发 20 请求恰好 5 成功/15 拒绝/无负余额;
幂等重放 1 笔扣费;AI 失败 RELEASED+REFUND 补偿+余额复原(无-key 故障服务器 500 实测);
零成本回归(history×20/favorite/share 公开页);IDOR;admin 授权(403/4xx);匿名限免(anon:* 无钱包);
reconcile dry-run 0 问题(余额=ledger 投影/无负余额/无重复幂等/usage↔ledger 引用一致);
真实 DeepSeek interpret:input_tokens=2856/output_tokens=1445 入库,cost_status=UNKNOWN(CONFIG_REQUIRED)。

## 备份/恢复(§94/§95)

pg_dump 814,426B(14 表含 8-C);pg_restore 往返 55433;经济 hash:ledger 18 条/sum 118、usage 18 —— 两库一致。

## 全量回归 + 工程门禁

见 COMPLETION_REPORT(46 脚本链 + lint/typecheck/build/diff-check/秘密扫描)。
