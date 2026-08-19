# Stage 7 Architecture

## Principles
- 产品化能力只包裹在 Stage 6 Reading Pipeline 外围;Calculator/Knowledge/Skill/LLM/Frontend 边界不变(§0);
- **零新依赖**(沙箱无网络):Auth=node:crypto scrypt+cookie 会话;持久化=JsonStore(文件)+JSONL 事件;Cache=进程内 TTL;RateLimit=复用 FixedWindowRateLimiter;
- 接口隔离:JsonStore 接口与 Stage 8 PostgreSQL 迁移兼容(改实现不改调用方)。

## Layers

```
Frontend(account/history/favorites/share/admin pages + Header 账户入口)
  ↓ cookie session(fp_session)+ anon(fp_anon)
API Routes(auth/account/readings/[id]/favorite·share·feedback/analytics/admin)
  ↓ 服务端授权(currentUser/requireAdmin/canAccessReading)
server/(env/json-store/stores/auth/owner/ops)
  ↓
Stage 6 Method Pipeline(create/interpret/chat;创建后 recordReadingCreated 写 meta)
```

## Request Flow
- middleware 注入 x-request-id(/api);route 内 newRequestId 兜底;错误 JSONL 记录 requestId/route/stage/errorType;
- create route 成功后:recordReadingCreated(method, reading)→ ReadingMeta(ownerUserId/ownerAnonId/method/summary)+ trackEvent(reading_completed);
- GET/DELETE reading:canAccessReading(meta, requester) 授权(登录 owner 优先;匿名 owner 按 anon cookie);无 meta 的 legacy 记录放行。

## ADR
- ADR-017 Stage 7 Productization Architecture(见 docs/decisions/)。
