/**
 * Stage 8-A.6,§27:生产环境 fail-fast(启动即校验;缺关键 env 直接抛错)。
 * edge-safe:不 import node:*;密钥文件(~/.dsh)由部署层注入 env 或由 provider 自解析。
 */
export async function register() {
  if (process.env.NODE_ENV === 'production') {
    const { assertProductionEnv } = await import('@/server/env');
    const errors = assertProductionEnv();
    if (errors.length > 0) {
      throw new Error('生产环境配置校验失败: ' + errors.join('; '));
    }
  }
}
