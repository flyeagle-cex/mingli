# Stage 8-G 上线前检查清单(LAUNCH_CHECKLIST,§139)

> 状态:VERIFIED_IN_STAGE8G(verify-stage8g/8f 已实测)/ PENDING_STAGE8H(需生产部署)/ BLOCKED(外部待办)。

| # | 项 | 状态 | 依据 |
|---|---|---|---|
| 1 | Domain / DNS | PENDING_STAGE8H | 需生产域名解析 |
| 2 | HTTPS / 证书 | PENDING_STAGE8H | 需生产 TLS |
| 3 | 环境变量(APP_URL/AUTH_SECRET/DATABASE_URL/REDIS_URL/DEEPSEEK_API_KEY) | VERIFIED_IN_STAGE8G | .env.example + env.ts fail-fast(8-B) |
| 4 | 数据库迁移 | VERIFIED_IN_STAGE8G | 8-B 回归 PASS |
| 5 | 备份 | PENDING_STAGE8H | 需生产调度(8-B runbook) |
| 6 | 健康检查 | VERIFIED_IN_STAGE8G | /api/health + 8-B/8-G 回归 |
| 7 | robots.txt / sitemap 验证 | VERIFIED_IN_STAGE8G | verify 04/05 |
| 8 | 私有页索引保护 | VERIFIED_IN_STAGE8G | verify 03/14(meta+头+robots) |
| 9 | 支付禁用验证 | VERIFIED_IN_STAGE8G | verify 09(PAYMENT_DISABLED + admin 403) |
| 10 | analytics 验证 | VERIFIED_IN_STAGE8G | verify 10/11b(事件落库) |
| 11 | 反馈可见 | VERIFIED_IN_STAGE8G | 8-F 回归(feedback/safety_issue) |
| 12 | 限流开启 | VERIFIED_IN_STAGE8G | login/register/reading/chat/payment 限流接线 |
| 13 | 管理员访问 | VERIFIED_IN_STAGE8G | 8-G 09b(admin 403 基线) |
| 14 | 密钥轮换 | PENDING_STAGE8H | 生产密钥注入前轮换 |
| 15 | 监控/告警 | PENDING_STAGE8H | 零监控代码(8-E 已述),需生产接入 |
| 16 | 法务复核(privacy/terms) | BLOCKED | LEGAL_REVIEW_RECOMMENDED(外部) |
| 17 | og:image / PWA 图标 | PENDING_STAGE8H | 1200×630 PNG 延迟 |
| 18 | Beta 切换决策门(Stage 8-H) | PENDING_STAGE8H | PUBLIC_BETA_ENABLED=true + PAYMENT_ENABLED=false |

## 说明

- VERIFIED_IN_STAGE8G = verify-stage8g.mjs(PASS 21/FAIL 0)+ verify-stage8f 回归(PASS 34/0)实测覆盖;
- PENDING_STAGE8H = 需真实生产环境/外部工具(域名、证书、监控、生产密钥、og 资源);
- BLOCKED = 外部依赖(法务、浏览器/工具链),当前无法在仓内关闭。
- Redis 真实服务、WebKit/Firefox 截图、Lighthouse/axe 均为外部/工具链待办(不影响仓内可验证核心正确性)。
