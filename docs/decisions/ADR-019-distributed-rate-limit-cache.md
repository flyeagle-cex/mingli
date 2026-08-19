Status:accepted
Date:2026-08-16

## Context
进程内限流/缓存多实例失效。

## Decision
- RateLimitStore + CacheStore 接口;当前 ProcessLocal 实现;生产适配 Redis(adapter contract);
- 不假装 Redis 已部署(§22/§73.9);缓存 key 必须含 engineVersion/knowledgeVersion(§25);
- 禁缓存私有数据(§24);真实 Redis 集成 BLOCKED_BY_ENVIRONMENT。
