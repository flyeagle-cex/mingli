# Stage 8-A Architecture

## 分层(§4)
Calculator/Knowledge/Skill/LLM 零修改;本 Stage 只升级 Infrastructure/Persistence。
- server/db/sql-driver.ts:SqlDriver 参数化接口(生产接 pg 驱动,零代码改动);
- server/db/postgres-store.ts / postgres-reading-repository.ts:与 JsonStore/FileSystemReadingRepository 同语义的 PG 实现;
- server/infra.ts:RateLimitStore + CacheStore 接口(ProcessLocal 实现;Redis adapter contract;真实集成 BLOCKED_BY_ENVIRONMENT);
- instrumentation.ts:生产 fail-fast(AUTH_SECRET/DEEPSEEK_API_KEY/APP_URL);
- middleware:nonce CSP(script-src nonce;style inline 文档化)+ x-request-id;
- /api/health:liveness + readiness(最小暴露);
- /share/[token] 改为 route handler:真实 404(§38)。

## 环境状态
- PostgreSQL/Redis 真实集成:**BLOCKED_BY_ENVIRONMENT**(沙箱无网络,无驱动);代码/契约/schema/迁移 dry-run 全部真实执行,绝不虚构 PASS(§70)。
