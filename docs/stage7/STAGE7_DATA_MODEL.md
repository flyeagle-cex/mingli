# Stage 7 Data Model

存储:.data/stage7/(gitignored;JsonStore 每实体一文件 + 事件 JSONL)

| Entity | File | 关键字段 |
|---|---|---|
| User | users/<id>.json | id,email,passwordHash,salt,role(user/admin),createdAt |
| Session | sessions/<id>.json | id,tokenHash,userId,expiresAt(30d) |
| ReadingMeta | reading-meta/<readingId>.json | ownerUserId,ownerAnonId,method,summary,status |
| Favorite | favorites/<userId>-<readingId>.json | userId,readingId(单一 truth,引用) |
| Share | shares/<token>.json | token,readingId,userId,revokedAt |
| Feedback | feedback/_events.jsonl | readingId,method,feedbackType,rating,comment |
| AnalyticsEvent | analytics/_events.jsonl | event,method,userId,anonId,success,latencyMs |
| ErrorRecord | errors/_events.jsonl | requestId,route,stage,errorType,status,message |

Reading 本体仍由 Stage 6 FileSystemReadingRepository 保存(含 chart/features/interpretation/conversation/versionAudit —— 满足 §8 可解释性);Stage 7 只增 ReadingMeta 索引,不复制 truth(§14/§44)。

删除级联(§31):删除 reading → 删 meta + favorites + shares;feedback/analytics 为 append-only 审计留痕。
