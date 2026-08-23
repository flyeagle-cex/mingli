# Stage 8-G 安全 QA(STAGE8G_SECURITY_QA)

> 私有索引保护 / XSS / IDOR / CSP / secret / JSON-LD / analytics 隐私。基线 8-D/8-F 回归保持。

## 1. 私有索引保护(三层)

- 页级 metadata robots(account/admin/pricing)+ X-Robots-Tag 全站 noindex + robots.txt disallow。
- verify-stage8g 03/14:私有页(account/admin/login/register/pricing)noindex、公开页 index 实测通过。
- robots ≠ security:真实授权仍服务端。

## 2. XSS 探测

- share/[token]/route.ts 的 esc() 转义 & < > " ;用户输入全部落入文本节点(非属性)。
- verify-stage8g 12:以 <script>/onerror 注入 tarot 问题 → 分享页 HTML 无 script/onerror(实测通过)。
- 注:esc 未转义单引号/反引号,但当前无双引号属性上下文使用,风险低。

## 3. IDOR / share 隐私(8-F/8-G 回归)

- canAccessReading(owner.ts):登录用户仅本人、匿名仅同 anon cookie;分享经显式 share 机制。
- share 页不渲染 userId/email/prompt/出生隐私(只显示 method/summary/解读快照/警告)。
- verify-stage8f 回归 PASS(34/0);8-G 15 嵌套回归 PASS。

## 4. CSP / 安全头

- middleware.ts nonce CSP:default-src 'self'、script-src 'self' nonce、style unsafe-inline、
  connect-src 'self'、object-src none、base-uri self、frame-ancestors none(8-A.8)。
- next.config headers:X-Content-Type-Options nosniff、X-Frame-Options DENY、
  Referrer-Policy strict-origin-when-cross-origin、Permissions-Policy camera/mic/geolocation=()。
- CSP connect-src 'self' 阻断任何第三方分析 SDK。

## 5. 密钥扫描

- secret scan 0(git grep sk-[A-Za-z0-9]{16,}/AUTH_SECRET/ALIPAY_PRIVATE_KEY 命中均为测试夹具与脱敏文档,非真实密钥)。
- 磁盘 .tmp-secret8e.txt 等已被 .gitignore 忽略(磁盘卫生项,未入库)。

## 6. JSON-LD 安全

- 静态字符串 JSON.stringify + dangerouslySetInnerHTML;无用户数据、无动态插值,安全。
- 无 FAQPage/Review 假 schema(不伪造结构化数据)。

## 7. analytics 隐私 payload

- /api/analytics/track 仅接受 event(白名单 12)+ method(≤20);无出生数据/问题全文/对话内容。
- reading 事件 form_submitted/reading_completed 不落身份(userId/anonId null)。
