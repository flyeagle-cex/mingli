# Stage 8-A Admin Role Model

- 角色:users.role ∈ {user, admin}(数据库 CHECK);运行时授权只读 DB role(§31);
- Bootstrap(§33):ADMIN_EMAILS 仅在 registerUser 时用于初始赋值;之后以 DB role 为准(运行时不做 email 匹配);
- 服务端校验:requireAdmin() 读 session→user.role;/admin + /api/admin/overview 403 保护(已验证);
- 扩展:未来可加 SUPPORT/MODERATOR(enum 扩展,不加新字段);
- ADR-020。
