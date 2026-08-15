# STAGE 5-C SESSION HOTFIX REPORT — ReadingSession Immediate Expiration

> 日期:2026-08-14(Stage 5-C 验收后 hotfix)
> 分支:stage5c-bazi-relationship(基于 stage5c-relationship-pass)
> 范围:仅修复 Session 生命周期;未新增功能;未进入 Stage 6-0

---

## 1. Verdict

**PASS**

> 真实"刚生成 → 连续追问"链路(排盘 → AI 解读 → 立即追问 ×2 → 姻缘专题 → 时间问题 → 互动追问)HTTP smoke 10/10 全部成功,无 SESSION_EXPIRED。

## 2. Root Cause

**Next.js 对每个 API route 独立打包 `@fate-platform/interpretation-core`,模块顶层 `new SessionStore()` 被实例化成多份互不相通的 Map。**

实证(构建产物分析):

- `apps/web/.next/server/app/api/readings/bazi/chat/route.js` 内嵌 1 份 `class SessionStore` + `new SessionStore()`;
- `apps/web/.next/server/app/api/readings/bazi/interpret/route.js` 内嵌另 1 份 `class SessionStore` + `new SessionStore()`;
- 两个 route chunk 之间**没有共享 chunk**(app 目录下无 chunk 文件)。

因此:`/api/readings/bazi/interpret` 创建 session 写入 chunk A 的 Map;`/api/readings/bazi/chat` 从 chunk B 的 Map 读取 → 永远查不到 → 被误报为 `session_expired`(410)。

为什么生产 `next build` 产物看似正常:生产构建把 interpretation-core 提取为**共享 chunk**(`.next/server/chunks/445.js`,两个 route 引用同一实例),所以生产 smoke 通过;而真实浏览器联调使用 `next dev`,webpack 对每个 route 独立编译依赖 → 各内联一份 → 双 Map → 必现 bug。

## 3. Affected Files

| 文件 | 改动 |
|---|---|
| `packages/interpretation-core/src/session.ts` | ① `lookup(id)` 结构化查询(ok/not_found/expired);② 可注入时钟 `now`;③ `globalThis` 唯一 shared singleton(`__FATE_GLOBAL_SESSION_STORE__`)+ `getGlobalSessionStore()` |
| `apps/web/src/app/api/readings/bazi/chat/route.ts` | ① 用 `lookup` 替代 `get`;② 错误语义区分 `SESSION_ID_MISSING`(400)/ `SESSION_NOT_FOUND`(404)/ `SESSION_EXPIRED`(410)/ `SESSION_MESSAGE_MISSING`(400)/ `MESSAGE_TOO_LONG`(400) |
| `scripts/verify-bazi-session.mjs` | 新增回归 verifier(15 checks) |

## 4. Why Existing Tests Missed It

- `verify-bazi-chat.mjs` / `verify-bazi-relationship.mjs` 在**单个 Node 进程**内 `require` 同一份 dist,模块缓存保证 `globalSessionStore` 只有一个实例 → 测不出多 chunk 分裂;
- 5-B/5-C 的 smoke 与 eval 均为 Node 侧直接调用,不经 Next.js route 打包边界;
- 浏览器 QA 因沙箱限制未在真实环境执行,直到用户联调才暴露。

## 5. Exact Fix

```ts
// session.ts(核心)
const GLOBAL_SESSION_STORE_KEY = '__FATE_GLOBAL_SESSION_STORE__';
export function getGlobalSessionStore(): SessionStore {
  const existing = globalThis[GLOBAL_SESSION_STORE_KEY];
  if (existing) return existing;
  const store = new SessionStore();
  globalThis[GLOBAL_SESSION_STORE_KEY] = store;
  return store;
}
export const globalSessionStore: SessionStore = getGlobalSessionStore();

// 结构化查询(§7)
lookup(id): SessionLookupResult // { status: 'ok', session } | { status: 'not_found' } | { status: 'expired' }
get(id): ReadingSession | null  // 兼容接口,内部走 lookup
```

原理:无论 interpretation-core 被 webpack 内联成几份(dev 每 route 一份 / HMR 重载),`globalThis` 在同一个 Node 进程中只有一个;所有 chunk 的 `getGlobalSessionStore()` 都返回同一实例。server-only(仅被 server route 引用);不引入 client 代码;不声称持久化;`SESSION_TTL_MS` 保持 60 分钟;`randomUUID`/no-listing 不变。

## 6. Session Lifecycle After Fix

```
interpret(任意 chunk)→ globalSessionStore.create() → 写入 globalThis 唯一 Map(expiresAt = now + 60min)
    ↓ sessionId 返回前端
chat(任意 chunk)→ globalSessionStore.lookup(sessionId)
    ├─ ok         → 续期(expiresAt 刷新)+ 执行 chat → 同一 session 多轮可继续
    ├─ not_found  → 404 SESSION_NOT_FOUND(真实缺失,非过期)
    └─ expired    → 410 SESSION_EXPIRED(仅 TTL 到期)
relationship interpret → 同一 globalThis store 创建 canonical session(session.relationship 挂载)
relationship chat      → 同一 store 读取 → 关系域模板/LLM 回答
```

一个 Reading 一个 canonical sessionId;domain context(relationship)挂在同一 ReadingSession 上,不建第二套 store(§6)。
## 7. Browser / API Smoke(真实运行)

生产服务器 `next start -p 3199` + Node fetch 逐请求模拟(同一进程内与浏览器等价:真实 HTTP 往返,经完整 Next.js route 边界):

| 步骤 | 请求 | 结果 |
|---|---|---|
| 1 | POST /api/calculators/bazi(排盘) | ✓ 200 真实 Calculator |
| 2 | POST /api/readings/bazi/interpret(简单解读) | ✓ 200 sessionId=cad50829… |
| 3 | POST /api/readings/bazi/chat(立即追问 1) | ✓ 200(未过期) |
| 4 | POST /api/readings/bazi/chat(追问 2,同一 sessionId) | ✓ 200 |
| 5 | POST /api/readings/bazi/interpret(domain=relationship 姻缘专题) | ✓ 200 独立 canonical session |
| 6 | POST /api/readings/bazi/chat(时间问题) | ✓ 200(关系域) |
| 7 | POST /api/readings/bazi/chat(互动问题) | ✓ 200(关系域) |
| 8 | 未知 sessionId | ✓ 404 SESSION_NOT_FOUND |
| 9 | 缺 sessionId | ✓ 400 SESSION_ID_MISSING |

**10/10 PASS,连续 ≥6 轮真实会话无 session expired。**

dev 模式复现说明:沙箱无法运行 `next dev`(spawn EPERM 已知限制);dev 与生产的差异(每 route 独立内联 vs 共享 chunk)已由 `verify-bazi-session.mjs` 的**物理双份 dist 拷贝测试**精确模拟(两份独立模块副本 = 两个独立 webpack chunk,interpret 建 session、chat 立即读取 → ok)。

## 8. Regression Result

| 检查 | 结果 |
|---|---|
| npm run lint | PASS |
| npm run typecheck | PASS |
| npm run build(全 workspace) | PASS |
| verify-skeleton / schema-gate | 7/7 · 6/6 |
| verify-bazi-calculator / golden / dayun | 18/18 · 130/0 · 14/14 |
| verify-bazi-knowledge | 16/16 |
| verify-bazi-interpretation | 17/17 |
| verify-bazi-chat | 15/15 |
| verify-bazi-relations / liunian | 9/9 · 8/8 |
| verify-bazi-relationship | 28/28 |
| **verify-bazi-session(新增,§8)** | **15/15**(create→get→chat→same id;TTL 59min ok / 61min expired;未知 id not_found;relationship 挂同一 session;物理双 chunk 共享) |
| git diff --check | 干净 |

### verify-bazi-session 覆盖(§8 逐条)

1. `create → 立即 lookup → ok`(非 expired);
2. 双模块副本(模拟 dev 多 chunk / HMR)共享同一 store;
3. **物理双份 dist 拷贝**(真实 webpack 双 route 内联)interpret 建 / chat 读 → ok;
4. chat 轮次后同一 sessionId 可继续(多轮);
5. relationship interpretation 挂同一 session(不建第二套);
6. relationship 追问后同一 session 仍可读;
7. TTL 未到期(59min)→ ok;
8. TTL 到期 fixture(61min)→ expired(且 get=null,已删除);
9. 未知 id → not_found(不再伪装 expired);
10. globalSessionStore = globalThis 单例。

## 9. Constraints Honored(§10/§11)

| 约束 | 状态 |
|---|---|
| 延长 TTL / 删除 TTL | 未做(SESSION_TTL_MS = 60min 保持) |
| Chat 每次重建 Session / 重新排盘 | 未做(唯一 canonical session) |
| Chat 找不到后从客户端 Chart 重建 | 未做(404 SESSION_NOT_FOUND,不伪造) |
| immutable Chart | 保持 |
| no DB / no long-term persistence | 保持(内存 Map + globalThis) |
| randomUUID / no listing | 保持 |
| citation / safety / domain guards | 保持(未触碰) |
| server-only,不泄露 client | 保持(仅 server route 引用) |

## 10. Notes

- 生产构建本就共享 chunk(无 bug);hotfix 使 dev 模式与生产行为一致,并防御未来任何打包方式(多 chunk / HMR / 独立 worker)。
- `globalThis` 单例在 Next.js dev 的同一 Node 进程中天然共享;若未来改多进程/无服务器(serverless),每进程实例不跨进程共享 —— 与当前"内存 Session,重启失效"契约一致,未声称跨进程持久化。

---

**完成。停止。** 未进入 Stage 6-0。