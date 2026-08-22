# ADR-023:生产基础设施故障策略

状态:Accepted · 日期:2026-08-21 · 关联:ADR-018/019/021/022

## 决策

1. 配置缺失 ≠ 服务不可达:缺 AUTH_SECRET/DEEPSEEK_API_KEY/APP_URL/DATABASE_URL/REDIS_URL → 启动失败;
   服务不可达 → 运行期降级(不因此拒绝启动)。
2. PostgreSQL 不可用:请求失败 + readiness 503;**无静默持久化回退**(生产绝不回退文件存储);
   恢复后连接池自动重连。
3. Redis 不可用:
   - 缓存 fail-open(缓存 ≠ 真相,§31);
   - 限流 fail-closed(安全敏感;与 ProcessLocal 错误分支一致;绝不无文档 fail-open);
   - readiness 200 + degraded:true + cache=down。
4. 错误映射:基础设施错误不原样返回用户(§36);内部只落脱敏结构化日志。

## 理由

- 限流是安全边界之一;fail-open 会移除防线,必须显式决策;
- 持久化是产品真相的唯一载体;任何静默回退都会制造双写漂移(§30 禁止)。

## 实测

- 生产运行时 + 死 Redis:login/create → 429;health → 200 degraded;
- DB 断连:ECONNREFUSED 上抛 + readiness 503(脚本级实测)。
