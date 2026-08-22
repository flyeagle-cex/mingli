# Security & Privacy(Stage 8-C.15,§74-§77)

## 客户端永不可信(§75/§126 实测)

- 客户端不能选:price / cost / plan / balance / refund amount / model cost —— 全部服务端计算;
- plan 变更仅 trusted workflow / admin 审计(无 PATCH /user plan 路径);
- 授信仅 admin API(服务端 role 校验;普通用户 403、匿名 4xx,实测);
- 用户账本/使用仅本人可读(IDOR 实测:A 的 ledger 不含 B 数据);admin 用户查询 = 经济元数据(不展示出生/问题/解读全文,§62)。

## 经济保护

- 负余额:CHECK(balance>=0)+ FOR UPDATE 并发控制(实测 20 并发 0 负余额);
- 重复扣费:(user_id, idempotency_key) UNIQUE ×2;实测同 key 两次 = 1 笔扣费 + replay;
- 免费额度滥用:匿名仅 FREE 限免、无钱包;限流(§77)继续独立生效;设备身份缺失的限制如实记录(§55)。

## 隐私(§71/§96)

- usage/ledger 不存:完整 prompt、interpretation 全文、出生数据;仅 product/method/amount/token 计数;
- 日志不含密钥/会话;Cost analytics 为聚合经济元数据。
