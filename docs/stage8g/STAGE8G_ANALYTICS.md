# Stage 8-G Analytics 漏斗(STAGE8G_ANALYTICS)

> 依据:apps/web/src/server/ops.ts + owner.ts + /api/analytics/track/route.ts + EvidencePanel + 5×interpret + 5×chat + favorite/share/feedback。

## 1. 事件白名单(12,/api/analytics/track ALLOWED)

landing_view, method_selected, reading_started, form_submitted, calculation_success,
interpretation_success, reading_completed, evidence_opened, chat_followup,
favorite_added, share_created, feedback_submitted。
未知事件 → 400(fail closed)。

## 2. 接线清单(server vs client;精确调用点)

| event | 层 | 调用点 | payload/身份 |
|---|---|---|---|
| landing_view | server | app/page.tsx:27 | userId:null, anonId:null |
| method_selected | server | app/method/[slug]/page.tsx:68 | method, null/null |
| form_submitted | server | server/owner.ts:61 | method, null/null(success:true) |
| reading_completed | server | server/owner.ts:62 | method, null/null |
| interpretation_success | server | 5× readings/<m>/[id]/interpret/route.ts | method, userId/anonId |
| chat_followup | server | 5× readings/<m>/[id]/chat/route.ts | method, userId/anonId |
| evidence_opened | client | components/reading/EvidencePanel.tsx:56(fetch) | event+method;会话内只上报一次 |
| favorite_added | server | readings/[id]/favorite/route.ts:31 | method, userId |
| share_created | server | readings/[id]/share/route.ts:39 | method, userId |
| feedback_submitted | server | readings/[id]/feedback/route.ts:56 | method, userId/anonId |

未接线(仅白名单,无发射点):reading_started、calculation_success。
额外:server 侧 favorite_removed(favorite/route.ts:26)直接写 store,但不在 /api/analytics/track 白名单内(13 个事件名实际落库)。

## 3. 隐私规则

- 客户端/API payload 仅 event + method(≤20 字符),无出生数据、问题全文、对话内容、身份明文。
- reading 相关事件不落身份:form_submitted/reading_completed 显式 userId:null, anonId:null
  (避免出生信息与用户关联);interpretation_success/chat_followup 带 userId/anonId(会话上下文)但不落内容。
- evidence_opened 客户端只发 {event, method};route 侧再按 currentUser/anonId 附加身份(不含内容)。

## 4. 非阻塞保证(§75)

- trackEvent(ops.ts)整体 try/catch + fire-and-forget(appendLine().catch(()=>{}));失败绝不阻断业务。
- EvidencePanel fetch 带 keepalive + .catch(()=>{});页面 server 侧 trackEvent 包裹 trackEventSafe(owner.ts)。

## 5. 存储

- analyticsStore → <dataDir>/analytics/_events.jsonl(JSONL 事件流);ADR-022:可观测事件,非产品真相
  (两种存储模式均保持文件追加)。

## 6. 漏斗定义(§72/§76 上线指标)

12 步:landing → east/west selected → method selected → reading started → form submitted →
calculation success → interpretation success → reading completed → evidence opened →
chat follow-up → favorite → share。
上线观测:landing_view / method_selected / form_submitted / reading_completed /
interpretation_success / chat_followup / evidence_opened(verify 11b 六事件实测落库)。

## 7. Beta 分析模式

- PUBLIC_BETA_ENABLED 只影响「免费体验阶段」口径(beta.ts);不影响 analytics 采集;
- analytics 无第三方 SDK(CSP connect-src 'self' 阻断外部分析),全部自托管 JSONL。
