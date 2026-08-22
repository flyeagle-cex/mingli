# Stage 8-B Completion Report — Real Production Services Integration

Date:2026-08-21 · Branch:stage8b-real-production-services · Base:stage8a-production-hardening(1fce7b5) · main:7f817c3(untouched)

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE8C**(条件:用户本机执行 Redis 真实服务验证脚本后补全;判定依据见 §46 与环境受限节)

## Git State

- branch:stage8b-real-production-services(自 stage8a-production-hardening 1fce7b5 创建)
- commit:<最终提交>(stage8b: integrate real postgres and redis services)
- tag:stage8b-real-production-services(annotated)
- main:7f817c3 untouched;working tree clean(提交后)

## PostgreSQL(全部真实执行)

- 服务:官方 PostgreSQL **14.23**(Windows x64 二进制经 npm 分发;initdb/postgres.exe 真实运行;ASCII 路径规避 Windows 编码缺陷);
- 驱动:node-postgres(pg 8.x)PostgresSqlDriver —— 冻结 SqlDriver 契约、参数化、Pool、事务(ADR-021);
- 认证:pg_hba scram-sha-256,错误口令 28P01 实测;
- schema:001_init.sql 实执行 —— 7 表/7 PK/3 UNIQUE/9 FK/5 索引/CHECK 全部实测;负向(23505/23514/23503)实测;级联实测;
- repository:PostgresReadingRepository 实库语义;snapshot immutable;typed 产品存储(pg-product-stores);
- transactions:BEGIN/COMMIT/ROLLBACK 实测(中途失败整体回滚);
- pool:DATABASE_POOL_MAX;idle 30s;空闲错误脱敏日志;close() teardown;
- health:200 ready database=ok(死 Redis 时 200 degraded:true cache=down,ADR-023);DB 断 → 503(脚本级实测)。

## Migration(全部真实执行)

- 源:20 users / 22 sessions / 817 readings / 204 meta / 3 favorites / 5 shares / 6 feedback 事件;
- dry-run PASS;孤儿 meta 15 → 跳过 warning(§44);
- 首次真实执行发现 **6 条 feedback 悬空(FK)→ 整体回滚(致命,§43/§45 实测)**;operator 独立工具修复(stage8b-remediate-feedback.mjs,原文件备份);
- 二次执行 PASS:单事务 0.48s;189 meta;0 feedback;源文件零修改;
- 幂等:重跑同计数无重复(实测);
- hash:817/817 canonical truth hash 一致(实测,不降标准);
- 故障(实测):malformed 源=致命;悬空 favorite=致命+回滚;duplicate 23505;无效 FK 23503;DB 不可达 ECONNREFUSED;

## Redis(代码全部就绪;真实服务 BLOCKED_BY_ENVIRONMENT)

- RedisCacheStore(get/set/delete/TTL PX/namespace+version+SHA-256 键);RedisRateLimitStore(Lua 原子 INCR+PEXPIRE,与 FixedWindowRateLimiter 同窗口语义);
- 接线:15 个限流调用点全部改经共享 RateLimitStore(限制/窗口/身份键不变);
- 故障策略实测(真实生产运行时 + 死 Redis):login/create → 429(fail-closed);health 200 degraded;缓存 fail-open(ADR-023);
- 真实服务测试:BLOCKED_BY_ENVIRONMENT —— 沙箱网络仅 npm registry,redis-server 无 npm 分发;
- 用户本机步骤:REDIS_INTEGRATION.md + scripts/verify-stage8b-redis.mjs(docker-compose.stage8b.yml 可一键起 redis:7.4-alpine)。

## Backup / Restore(全部真实执行)

- pg_dump 14.9(官方二进制)-Fc --no-owner --no-privileges:767,486 bytes;manifest{sha256,sizeBytes,tableCounts,无凭据};
- 版本对齐实测:pg_dump 14.9 拒绝 16.14 服务端(官方 >1 major 守门)→ 验证栈统一 14.23;
- pg_restore 14.9 往返:恢复至专用实例(127.0.0.1:55433),7 表行数全部一致;817/817 truth hash 一致;
- 非空拒绝:二次恢复(无 --force)被拒(实测);--force 仅限显式测试库(§10 断言)。

## Runtime

- 接线:instrumentation 生产 fail-fast(env.ts,edge-safe)+ initInfrastructure(幂等,Node-only 惰性接线);
- 生产禁回退实测:缺 REDIS_URL → 启动失败;死 Redis → 429(绝不回退进程内);
- 生产构建 + PG + 死 Redis 运行时:health/degraded/fail-closed/share-404 全实测;
- 5 Method smoke(生产构建,测试 NODE_ENV,文档化):create 5/5、同 cookie GET 5/5、register/share 200→404(revoke 真实 404)、feedback 200、history 200;
- **全部 smoke 实体直接 SQL 验证存在于 PostgreSQL**(readings/shares/feedback/reading_meta/users)。

## Product Regression

- Bazi / Liuren / Meihua / Astrology / Tarot:create+读取全过;Calculator/Knowledge/Skill/LLM 零修改;
- 平台核心 diff 可审计(仅 infra/store/route 接线层)。

## Security Regression

- 撤销 share true-404 保持(§28 实测);scram 数据库口令;CSP/会话/限流语义不变;秘密扫描 0 命中;
- key 纪律:身份数据 SHA-256 后才入 Redis key(§12)。

## Verification Results(逐项,真实数字)

- verify-stage8b:**PASS 13 / BLOCKED_BY_ENVIRONMENT 1 / FAIL 0**(exit 0;真实 PG 全链路 + HTTP);
- 全量回归链(46 脚本,含 verify-stage7/verify-stage8a/全部 Stage 6 与 5 Method production 脚本):**FAILED_COUNT = 0**(真实模型 chat 亦全过);
- verify-stage8a:**26/26 PASS**(env 断言适配 runtimeNodeEnv 后);
- lint:0 错误 0 警告;typecheck:0 错误;build(web + workspace --if-present):成功;
- git diff --check:干净;秘密扫描:0 命中;
- vitest:BLOCKED_BY_ENVIRONMENT(tinypool fork EPERM,与 Stage 8-A 相同)。

## Environment-Limited Items(§21:绝不虚构 PASS)

| 项 | 状态 | 用户本机复现 |
|---|---|---|
| Redis 真实服务(cache TTL/分布式限流/多客户端) | BLOCKED_BY_ENVIRONMENT | docker compose -f docker-compose.stage8b.yml up -d redis → node scripts/verify-stage8b-redis.mjs |
| next dev | BLOCKED_BY_ENVIRONMENT(子进程管道 EPERM) | 用户本机可直接 npm run dev |
| vitest | BLOCKED_BY_ENVIRONMENT(tinypool EPERM) | 用户本机 npm test |

## Changed Files(主要)

- apps/web/src/server/{env.ts,infra.ts,infra-bootstrap.ts,stores.ts,reading-repo-factory.ts,db/*,redis/*}
- apps/web/src/{instrumentation.ts,middleware.ts(不变),app/api/health/route.ts,app/api/**/limiters,routes}
- apps/web/{package.json,next.config.ts,custom-server.mjs}
- scripts/{pg-schema-bootstrap,migrate-stage7-to-postgres,stage8b-multi-client,backup-postgres,restore-postgres,stage8b-failure-tests,verify-stage8b,verify-stage8b-redis,stage8b-remediate-feedback}.mjs + scripts/stage8b/lib.mjs
- docs/stage8b/*(8 文档)+ ADR-021/022/023 + docker-compose.stage8b.yml + .env.example

## Architecture Boundaries

Calculator unchanged / Knowledge unchanged / Skills unchanged / LLM fact contract unchanged / No new Method / No payment / No cloud account。

## Known Warnings

1. Redis 真实服务验证待用户本机执行(唯一环境受限核心项);
2. 沙箱测试实例使用 checkpoint_timeout=3600/fsync=off(仅测试环境,生产不适用);
3. 验证栈为 PG 14.23(与 pg_dump 14.9 对齐);生产可用 14/15/16(驱动与 schema 与版本无关);
4. analytics/errors 事件流保持 JSONL 文件(非产品真相,ADR-022)。

## Stage 8-B Stop

> Stage 8-B ends here. Do not start Stage 8-C without a new explicit instruction.
