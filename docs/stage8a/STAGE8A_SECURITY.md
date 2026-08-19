# Stage 8-A Security

- CSP:middleware 动态 nonce(script-src 'self' 'nonce-…');style 'unsafe-inline' 保留(UI 组件内联样式;文档化,§35);其余:default-src 'self'/object-src 'none'/frame-ancestors 'none'/base-uri 'self';
- Headers:nosniff/X-Frame-Options/Referrer-Policy/Permissions-Policy(Stage 7 保留)+ CSP(nonce);
- Share(§37-38):32B token 存储/撤销不变;公开页 route handler → invalid/revoked 真实 404;不暴露 userId/email/出生隐私;
- Env fail-fast(§27-28):production 缺 AUTH_SECRET/DEEPSEEK_API_KEY/APP_URL → 启动失败;
- 会话(§29):token 仅存哈希;httpOnly/SameSite=Lax/Secure(prod);30d;logout 删除;
- 日志隐私(§43):password/token/key/出生数据不入日志。
