# Stage 8-G 上线配置(LAUNCH_CONFIGURATION)

> 依据:.env.example + apps/web/.env.example + server/beta.ts + migrations/002b_commercial_seed.sql + ops.ts + 各路由限流。

## 1. 环境变量表

| 变量 | 用途 | 阶段 |
|---|---|---|
| PUBLIC_BETA_ENABLED | Free Public Beta 开关(显式,不靠 NODE_ENV) | 8-G(beta.ts) |
| PAYMENT_ENABLED | 支付结账开关(冻结=false) | 8-D |
| PAYMENT_MODE | sandbox / live(不按 key 猜) | 8-D |
| APP_URL | metadataBase/canonical/OG 基准(生产必填) | 8-G/8-B |
| SITE_URL | sitemap/robots 基准(SITE_URL ?? APP_URL) | 7 遗留 |
| AUTH_SECRET | ≥16 字符,生产缺失 fail-fast | 8-B |
| ADMIN_EMAILS | 逗号分隔,注册授予 admin | 8-B |
| DATABASE_URL | PostgreSQL(生产必填,filesystem 回退被拒) | 8-B |
| DATABASE_SSL / DATABASE_POOL_MAX / DATABASE_CONNECT_TIMEOUT_MS | 连接/TLS | 8-B |
| REDIS_URL | 分布式限流/缓存(生产必填) | 8-B |
| DEEPSEEK_API_KEY / DEEPSEEK_BASE_URL | AI provider(server-only) | 8-B |
| INFRA_MODE / FATE_DATA_DIR | 存储模式 auto/postgres/filesystem | 8-B |
| ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY / ALIPAY_PUBLIC_KEY(+_FILE) | 支付宝凭证(仅服务端) | 8-D |
| PAYMENT_PROVIDER / PAYMENT_RECOVERY_ENABLED / PAYMENT_PENDING_STALE_MINUTES / PAYMENT_PROVIDER_TIMEOUT_MS / PAYMENT_RECONCILIATION_* / PAYMENT_WEBHOOK_MAX_BYTES / PAYMENT_MANUAL_REVIEW_THRESHOLD | 支付运营 | 8-E |

## 2. Beta 免费额度(DB seed,非硬编码)

- 配额定义在 plans 表(migrations/002b_commercial_seed.sql):
  FREE:{reading_daily_quota=3, chat_daily_quota=5, reading_price_credits=5, chat_price_credits=2, allow_credit_usage=false};
  MEMBER:{10/30, 5/2, true}。
- pricing_versions:READING_STANDARD=5 credits、CHAT_FOLLOWUP=2 credits。
- 结论:免费额度数值住在 DB seed 配置,不在代码硬编码(变更走 migration)。

## 3. 限流清单(60s 窗口)

| 端点 | 限制 |
|---|---|
| register | 5/min |
| login | 10/min |
| feedback | 10/min |
| share | 10/min |
| readings create(×5 方法) | 30/min |
| interpret(×5) | 20/min |
| chat(×5) | 20/min |
| payments checkout | user 30/min, ip 60/min |
| webhook alipay | ip 2000/min(burst) |
| admin recovery/refund-recover/review-action | 60/min |
| admin refund/stale | 20/min |

注:ops.ts 定义 LOGIN/REGISTER/FEEDBACK/SHARE_LIMITER 常量,但路由实际 inline consumeRateLimit(数值一致)。

## 4. 支付冻结配置

- PAYMENT_ENABLED=false(根 + apps/web .env.example);checkout 返回 PAYMENT_DISABLED;
  pricing/billing 显示「购买功能暂未开放」;webhook 仍履约(基础设施保留)。

## 5. 翻转到 Beta

- PUBLIC_BETA_ENABLED=true(对外显示「免费体验阶段」口径)+ PAYMENT_ENABLED 保持 false。
- 两条开关独立(beta.ts:publicBeta 只读 PUBLIC_BETA_ENABLED;支付读 PAYMENT_ENABLED)。
