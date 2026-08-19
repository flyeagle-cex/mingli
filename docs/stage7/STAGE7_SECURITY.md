# Stage 7 Security

## Secrets(§29/§48)
- DEEPSEEK_API_KEY / AUTH_SECRET / ADMIN_EMAILS 仅 server 端(provider/env.ts);前端 bundle 无密钥;.env.example 只含占位;
- AUTH_SECRET 参与会话 token 哈希(缺省 <16 字符时进程内随机,重启会话失效 → env 校验警告)。

## Auth / Authorization(§11/§25)
- 口令:scrypt + 随机 salt + timingSafeEqual;会话:256bit 随机 token,仅存 SHA-256(authSecret:token) 哈希,httpOnly+SameSite=Lax+Secure(prod);
- 授权矩阵:Reading GET/DELETE/favorite/share/feedback 全部服务端校验;User A 无法读/删 B;匿名只能访问自己 anon cookie 创建的;Admin=users.role 服务端校验(前端隐藏按钮不算安全)。

## Share Security(§15-16)
- Private by default;显式创建;token=32 字节 base64url(不可枚举);revoke 立即失效(内容级不可访问);公开页不暴露 userId/email/prompt/模型元数据/出生隐私输入。

## Headers / 注入
- CSP(default-src 'self';style/script 允许 inline —— MVP 妥协,见 Warnings)+ nosniff + X-Frame-Options DENY + Referrer-Policy + Permissions-Policy;
- Prompt Injection:Knowledge/user question/history/feedback 仍是 Untrusted Input;不得覆盖 System/Skill/Truth(§30);React 默认转义防 XSS。

## Logs / Privacy(§9/§22)
- 错误日志不含 password/session/API key/Authorization/敏感个人内容;Analytics 只存 event/method/time/success/latency/身份 id,不存完整出生信息/问题/对话。
