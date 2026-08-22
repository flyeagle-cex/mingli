# ADR-022:Redis 基础设施(CacheStore/RateLimitStore 异步化 + key 纪律)

状态:Accepted · 日期:2026-08-21 · 关联:ADR-019(分布式限流缓存)

## 决策

1. Stage 8-A 的同步 CacheStore/RateLimitStore 接口异步化(Promise)—— 同步接口无法容纳真实 Redis 客户端
   (网络 I/O);ProcessLocal 实现保持语义仅包装为 async。这是对 Stage 8-A 设计缺口的显式修正
   (code is executable truth;文档化 + 回归覆盖)。
2. Redis 客户端:官方 node-redis(redis 6.x,MIT),共享单例,指数退避重连 ≤2s。
3. Key 纪律:namespace+version+env+domain,身份数据先 SHA-256 再入 key(§12);
   calculator/evidence 冻结 key 原样传入,Redis 层统一哈希。
4. analytics/errors 事件流保持 JSONL 文件(可观测事件,非产品真相;PG schema 无对应表)。

## 后果

- 所有限流调用点改为 await consumeRateLimit(...)(登录/注册/分享/反馈/5 方法 create/interpret/chat);
   限制/窗口/身份键全部不变(§8-B.8);
- 生产缺 REDIS_URL 启动失败;死 Redis → 缓存 fail-open、限流 fail-closed(ADR-023);
