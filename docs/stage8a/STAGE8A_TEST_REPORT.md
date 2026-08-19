# Stage 8-A Test Report

## verify-stage8a(26/26 PASS,真实执行)

- §59 schema 解析:7 表 + favorite unique + session token_hash unique + 4 索引 + FK 级联 —— 源码断言;
- §59 repository 契约:FileSystem == InMemory 同语义(create/get/interpret/chat/delete)+ snapshot immutable(update 不改 chart 字段);
- §60 迁移 dry-run:对真实 Stage 7 数据执行(775 readings / 157 meta / 10 孤儿 meta → 跳过警告);Summary/Validation/BLOCKED 说明齐全;favorites/shares 悬空=致命错误;
- §41 备份/恢复往返:backup 真实执行 → restore 至独立探测目录 → 文件数一致 → 清理探测目录(真实数据零触碰);
- §27/28 env fail-fast:assertProductionEnv 生产缺 AUTH_SECRET/KEY/APP_URL → 抛错(源码语义)+ instrumentation.ts 启动校验存在;
- §45 /api/health:200 + liveness/readiness/storage(真实 HTTP);
- §34/38 CSP:首页 CSP 含 script nonce 且无 script unsafe-inline(真实 HTTP;middleware 全路由覆盖);
- §73.13 share:无效 token → 真实 404(真实 HTTP);
- §65 回归烟雾:5 Method create 全部 200。

## 前序全量回归(45/45 PASS)

Stage 6 全量 verify(44 脚本)+ verify-stage7(29 checks)—— 全部重新运行,零回归。
(回归脚本以 node 直跑;verify 脚本内的子进程管道在沙箱下 EPERM,已改为 in-process import 调用,§63。)

## 工程门禁

- lint(eslint,全 workspace --if-present):0 错误;
- typecheck(tsc --noEmit,web + 4 core 包):0 错误;
- build(next build --experimental-build-mode compile + workspace --if-present):成功;
- git diff --check:干净;diff 秘密扫描:0 命中。

## 环境受限(§70 如实标注)

- PostgreSQL/Redis 真实集成:BLOCKED_BY_ENVIRONMENT(沙箱无网络、无驱动);
- 迁移真实 PG 执行 / pg_dump:NOT EXECUTED(流程文档化);
- vitest:BLOCKED_BY_ENVIRONMENT(tinypool fork 子进程 EPERM);确定性验收由 45+26 verify 覆盖。
