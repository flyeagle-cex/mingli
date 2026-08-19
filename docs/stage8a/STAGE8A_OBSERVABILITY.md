# Stage 8-A Observability

- requestId:middleware x-request-id(/api)+ route 兜底;
- 错误分类(§44):沿用平台 PlatformError 语义;错误 JSONL 记录 requestId/route/stage/errorType/status/message;
- 平台收集:logError 同时 console.error(结构化 JSON),容器/平台日志采集可用;JSONL 在 ephemeral 文件系统不可靠 → 文档化(§53);
- health:/api/health(liveness=true;readiness=driver 状态;storage=postgres|filesystem;最小暴露 §46);
- 延迟:PlatformObserver timing 保留。
