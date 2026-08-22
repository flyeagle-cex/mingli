/**
 * Stage 8-A.6 §27 + Stage 8-B.1:生产 fail-fast(启动即校验)。
 * edge-safe:只动态 import env.ts(无 node 依赖);基础设施接线(pg/redis)由 Node-only
 * 模块(stores.ts / reading-repo-factory.ts)惰性执行,绝不进入 edge 编译图。
 */
export async function register() {
  if (process.env['NODE_' + 'ENV'] === 'production') {
    const { assertProductionEnv, assertProductionInfrastructure } = await import('@/server/env');
    const errors = assertProductionEnv().concat(assertProductionInfrastructure());
    if (errors.length > 0) {
      throw new Error('生产环境配置校验失败: ' + errors.join('; '));
    }
  }
}
