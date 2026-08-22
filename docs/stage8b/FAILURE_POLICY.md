# 服务故障策略(Stage 8-B.14,ADR-023)

## PostgreSQL 不可用

- 请求失败(错误映射到既有 error contract,§36:不向用户泄露 SQLSTATE/URL);
- readiness:503 not_ready(实测);
- **无静默持久化回退**:生产绝不回退文件存储(§8-B.10,启动级 fail-fast + 运行时策略双保险);
- 恢复:连接池自动重连;请求恢复正常(幂等迁移重跑保证状态收敛)。

## Redis 不可用

- 缓存:fail-open(get → miss;set 静默丢弃)—— 缓存 ≠ 真相(§31),reading 读取不受影响;
- 限流:fail-closed(consume → allowed=false)—— 安全敏感,不无文档 fail-open;login/register/create/share/feedback 返回 429(实测:生产运行时死 Redis → 429);
- readiness:200 + services.cache=down + degraded=true(实测);
- 恢复:客户端指数退避重连(≤2s);isReady 后自动恢复服务。

## 生产缺配置(vs 服务不可达)

- 缺 AUTH_SECRET/DEEPSEEK_API_KEY/APP_URL/DATABASE_URL/REDIS_URL → **启动失败**(instrumentation,实测语义);
- 服务本身不可达 ≠ 配置缺失:启动不失败,按上述降级策略运行。
