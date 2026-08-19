Status:accepted
Date:2026-08-16

## Context
Admin 权限需要持久化角色与明确 bootstrap。

## Decision
- users.role ∈ {user,admin}(DB CHECK);运行时授权只读 DB role;ADMIN_EMAILS 仅注册 bootstrap;服务端 requireAdmin 校验;未来可扩展 SUPPORT/MODERATOR。
