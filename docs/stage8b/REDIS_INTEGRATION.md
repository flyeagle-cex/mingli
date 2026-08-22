# Redis 集成(Stage 8-B.7/8-B.8)—— 代码就绪,真实服务 BLOCKED_BY_ENVIRONMENT

## 实现(已就绪)

- redis-client.ts:共享单例 createClient(REDIS_URL,connectTimeout,指数退避重连 ≤2s);错误只落脱敏结构化日志;
- RedisCacheStore:CacheStore 契约 get/set/delete;TTL=PX;key = fate:{env}:v1:cache:{sha256(rawKey)};JSON 序列化;
- RedisRateLimitStore:RateLimitStore 契约;Lua 原子 INCR+PEXPIRE(窗口自首次请求,与 FixedWindowRateLimiter 语义一致);key = fate:{env}:v1:rl:{sha256(key)}:{limit}:{windowMs};
- key 纪律(§12):身份数据(ip/输入)先 SHA-256 再入 key;版本化+namespace+env-aware;
- 故障策略(ADR-023):cache fail-open(miss 不回源破坏真相);rate limit fail-closed(allowed=false);命令级超时 REDIS_COMMAND_TIMEOUT_MS。

## 为什么真实服务 BLOCKED

沙箱网络仅允许 npm registry(经本地代理);redis-server 二进制无 npm 分发;github/download.redis.io/winget 通道全部连接重置。

## 用户本机复现步骤(Windows,§49)

1. 获取 redis-server:官方 Windows 移植(tporadowski/redis 5.0.14.1)或 Memurai 开发者版;
2. 启动:redis-server.exe --port 6379(仅本机绑定);
3. 运行真实服务测试:
     set REDIS_URL=redis://127.0.0.1:6379
     node scripts/verify-stage8b-redis.mjs  (交付脚本:cache roundtrip/TTL/delete/versioned keys/rate-limit/多客户端)
4. 生产运行时:启动 Next 服务并设 REDIS_URL;health 应显示 services.cache=ok;
5. 故障演练:停 redis → health degraded:true;login 返回 429(fail-closed);缓存 miss 不影响 reading 读取(§31)。

## 交付的 Redis 验证脚本

scripts/verify-stage8b-redis.mjs:对真实 Redis 执行 cache set/get/delete/TTL 过期/namespace/versioned key、
rate-limit 窗口/原子性、两个独立 client 共享计数;不可达时全部标注 BLOCKED_BY_ENVIRONMENT。
