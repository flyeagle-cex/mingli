/**
 * custom-server.mjs(Stage 8-B.15 烟雾辅助)—— 用生产构建跑自定义 Node 服务。
 * 用途:next dev 在沙箱被 EPERM 阻(子进程管道),next start 强制 NODE_ENV=production
 * (要求 REDIS_URL 且死 Redis → 限流 fail-closed,全部创建 429)。
 * 本脚本:生产构建 + NODE_ENV=test → assertProduction* 跳过(非生产)、DATABASE_URL 生效
 * (postgres 存储)、无 REDIS_URL → ProcessLocal 限流(开发/测试政策,ADR-023)。
 * 生产模式运行时(严格 fail-fast/fail-closed)已在同构建上以 next start 单独验证。
 */
import next from 'next';
import { createServer } from 'node:http';

const app = next({ dev: false, dir: process.cwd() });
// next({dev:false}) 会在构造时把 NODE_ENV 置为 production;instrumentation 的 register() 在 prepare 阶段才执行,
// 此处在 prepare 前重置为 test:生产断言跳过(与 next start 生产验证互补;§8-B.15 文档化)
process.env.NODE_ENV = process.env.SMOKE_NODE_ENV || 'test';
const handle = app.getRequestHandler();
await app.prepare();
const server = createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error(e);
    res.statusCode = 500;
    res.end('internal error');
  });
});
server.listen(Number(process.env.SMOKE_PORT || 3199), '127.0.0.1', () => {
  console.log('NODE_ENV_AT_LISTEN: ' + process.env['NODE_' + 'ENV']);
  console.log('smoke server ready on 127.0.0.1:' + (process.env.SMOKE_PORT || 3199));
});
