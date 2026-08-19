# Stage 8-A Deployment

## 必需环境变量(.env.example)
- DEEPSEEK_API_KEY / AUTH_SECRET(≥16)/ ADMIN_EMAILS(可选)/ APP_URL(生产必填)/ DATABASE_URL(PG 上线后)/ FATE_DATA_DIR(文件存储期);

## 流程
1. cp .env.example .env → 填写;
2. npm install(联网环境);npm run build;
3. (PG)执行 apps/web/src/server/db/migrations/001_init.sql;
4. (PG)node scripts/migrate-stage7-to-postgres.mjs --target=postgres(先 dry-run);
5. npx next start -p 3199;
6. 探针:GET /api/health;
7. 备份:见 BACKUP_RESTORE.md;
8. 回滚:PG 故障 → 恢复文件存储(JsonStore 未删)+ 回退 commit。

## 生产注意
- NODE_ENV=production 启动自动 fail-fast(instrumentation.ts);
- HTTPS 终止后 cookie Secure=true 自动生效;
- 容器:文件存储需持久卷(.data);PG 上线后无此约束。
