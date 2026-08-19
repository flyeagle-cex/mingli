# ADR-017 — Stage 7 Productization Architecture(Zero-New-Dependencies)

Status:accepted
Date:2026-08-16

## Context
Stage 7 需加入 Auth/持久化/历史/收藏/分享/反馈/Analytics/限流/监控/SEO/PWA,但沙箱无网络无法安装 PostgreSQL/Prisma/next-auth 等依赖。

## Decision
1. **零新依赖**:Auth=node:crypto(scrypt+timingSafeEqual)+ httpOnly cookie 会话;不自造密码学协议;
2. **持久化**:复用 Stage 6 FileSystem 模式 → JsonStore(每实体一文件,原子写)+ JSONL 事件;接口与未来 PostgreSQL 迁移兼容;
3. **Share token**:32 字节 crypto random(base64url),不可枚举;revoke 标记;
4. **Admin role**:users.role + 服务端校验;bootstrap 经 ADMIN_EMAILS env;
5. **Rate limit**:复用 FixedWindowRateLimiter,新增 login/register/feedback/share 独立限流;
6. **Cache**:进程内 TTL,key 含 engineVersion/knowledgeVersion;禁缓存私有数据;
7. **Analytics**:trackEvent fire-and-forget JSONL;失败不阻断业务;最小字段(§9)。

## Consequences
- 单实例部署前提(文件存储/进程内限流缓存)→ Warning,Stage 8 可换 PostgreSQL/Redis(接口不变);
- AUTH_SECRET 缺省时重启会话失效(env 校验警告);
- 未引入 PWA service worker(仅 manifest+icon;避免私有 API 误缓存,§28)。
