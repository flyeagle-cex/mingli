# Payment Security(§80-§86/§169 实测)

- 伪造签名 webhook:0 履约 + 0 GRANT + 事件 INVALID_SIGNATURE(实测);
- 金额不符(0.01 vs 10.00)→ AMOUNT_MISMATCH 拒绝(实测);币种不符 → CURRENCY_MISMATCH(校验矩阵);
- 假 success 页:404 + 0 新履约(实测);无 paid=true 路径(§180);
- 客户端价格/credits/会员时长操纵:服务端目录权威(实测);
- IDOR:订单列表仅本人(实测);退款/支付后台仅 ADMIN(403 实测);
- 密钥:服务端 env / PEM 文件;不入库/日志/git;秘密扫描 0 命中;
- 不保存卡数据/PAN/CVV;事件只存 body_hash(§40)。
