# Stage 8-D Test Report

## verify-stage8d:PASS 20 / FAIL 0 / BLOCKED_BY_EXTERNAL_CREDENTIAL 1 / NOT_RUN 1

覆盖:8-D 表/目录种子;checkout 服务端定价+幂等+伪造价格忽略;伪造签名 webhook 零履约;
合法 RSA2 通知 → FULFILLED + 恰 1 GRANT + 余额投影;金额不符拒绝;100 串行 + 100 并发重放 = 1 GRANT;
会员购买/计划推导/延期 30d/过期回落 FREE;退款 403/补偿条目/余额不足 MANUAL_REVIEW;
假 success 页 404 零履约;IDOR;reconcile-payments 0 问题;
验签 = 本地密钥对真实 RSA2-SHA256(UNIT 级);真实网关调用 BLOCKED_BY_EXTERNAL_CREDENTIAL(如实)。

## 备份/恢复(§123-§125)

pg_dump 891,342B(19 表含 8-D)→ pg_restore 往返 55433;支付表行数一致;
支付/经济 hash:orders 17 / events 47 / memberships 10 / refunds 6 / ledger 53(s=1336)—— 两库一致。

## 全量回归 + 工程门禁

见 COMPLETION_REPORT(46 脚本 + 8b/8c/8d + lint/typecheck/build/diff-check/秘密扫描)。
