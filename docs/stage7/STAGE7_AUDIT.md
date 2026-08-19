# Stage 7-A — Production Audit

Date:2026-08-16 · Branch:stage7-productization · Base:stage6k-eastern-deep-topics(73dce34)

## Status Matrix

| Capability | Status | Notes |
|---|---|---|
| Frontend | EXISTS | Next 15.5.23 + React 19 + @fate-platform/ui(水墨设计系统);5 Method 页面 + 东/西方大厅 |
| API | EXISTS | /api/readings/{5 methods}(create/get/interpret/chat/delete)+ /api/locations/china |
| Database | PARTIAL | FileSystemReadingRepository(JSON per reading,.data/ gitignored);无 User/Favorite/Share/Feedback/Analytics 概念 |
| Auth | MISSING | 无登录/注册/会话;无用户身份 |
| Session | MISSING | 无会话机制(仅匿名体验) |
| Reading persistence | EXISTS | 每 reading 一个 JSON(含 chart/features/interpretation/conversation/versionAudit) |
| Chat persistence | EXISTS | conversation 数组持久化于 reading JSON |
| Rate limit | PARTIAL | FixedWindowRateLimiter 仅用于 readings create/interpret/chat |
| Cache | MISSING | 无 calculator/evidence 缓存 |
| Analytics | MISSING | 无事件埋点 |
| Monitoring | PARTIAL | PlatformObserver 结构化事件(进程内);无请求关联/无错误持久化/无 Admin 视图 |
| SEO | PARTIAL | 部分页面 metadata;无 sitemap/robots/OG/canonical |
| PWA | MISSING | 无 manifest/icons |
| Security | PARTIAL | Secrets server-only(DEEPSEEK_API_KEY);无 CSP/安全响应头/授权模型 |
| Environment | PARTIAL | 无 .env.example;env 未校验 |

## Key Findings

1. **无网络安装依赖**(沙箱):Stage 7 必须 **零新依赖**;Auth 用 node:crypto(scrypt)+ httpOnly cookie;持久化复用/扩展 FileSystem JSON store 模式;不引入 PostgreSQL/Prisma/Drizzle/next-auth;
2. Reading 已持久化且含完整版本审计(engine/schema/skill/knowledge/prompt/model)——满足「历史 Reading 可解释」要求,复用即可;
3. 平台边界清晰:Calculator/Knowledge/Skill/LLM/Frontend 分层不可破坏;产品化能力全部包裹在 Reading Pipeline 外围;
4. 现有 Rate Limiter 可复用(进程内);Cache 需自建(进程内 TTL,versioned key);
5. Admin 无任何实现,需服务端角色校验。

## Chosen Implementations(§6 记录)

| Domain | Choice | Reason |
|---|---|---|
| Auth | 自建 cookie 会话 + scrypt 口令哈希(node:crypto);不发明密码学协议 | 无网络装包;标准原语;最小可逆 |
| Persistence | .data/stage7/*.json(users/sessions/reading-meta/favorites/shares/feedback/analytics/errors)+ JSONL 事件 | 复用既有 FileSystem 模式;零依赖;重启可恢复;迁移=文件格式版本化 |
| Share token | 32 字节 crypto random(base64url);revoke 标记 | 不可枚举(§49 禁止顺序 id) |
| Admin | users.role='admin' + 服务端校验;bootstrap 用 ADMIN_EMAILS env | 服务端强制;前端隐藏按钮不算安全 |
| Rate limit | 复用 FixedWindowRateLimiter,新增 login/register/share/feedback 限流 | 已有实现;零新依赖 |
| Cache | 进程内 TTL Map;key = method+normalizedInput+engineVersion / knowledgeVersion | 只缓存确定性计算与 evidence;禁缓存用户私有数据 |
| Analytics | trackEvent → JSONL append,fire-and-forget | 与业务解耦;Analytics 失败不影响 Reading |
| Request ID | middleware 注入 x-request-id + response header;结构化错误 JSONL | 全链路关联(§23) |
| SEO/PWA | metadata + sitemap.ts + robots.ts + manifest.ts(SVG icon)+ /account /admin noindex | Next 原生;无依赖 |

## Risks

- 文件存储非生产级多实例方案(单实例部署前提)→ 记录为 Warning,未来 Stage 8 可换 PostgreSQL(接口已隔离);
- 进程内限流/缓存在多实例下不共享 → Warning;
- 无 TLS 终止配置(部署层职责)→ Warning。
