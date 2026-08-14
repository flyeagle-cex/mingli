/**
 * Next.js 自定义 webpack 配置(独立模块,可被 worker 序列化加载)
 * 当 experimental.workerThreads 启用时,webpack 函数必须可从独立文件导入。
 *
 * 注:为避免引入 webpack 类型依赖,使用最小结构类型。
 * 实际配置类型由 Next.js 在运行时注入(config 为 webpack Configuration)。
 */

interface ResolveConfig {
  extensionAlias?: Record<string, string[]>;
}

interface WebpackConfigShape {
  resolve?: ResolveConfig;
}

export function webpackConfig(config: WebpackConfigShape): WebpackConfigShape {
  config.resolve = config.resolve ?? {};
  config.resolve.extensionAlias = {
    '.js': ['.ts', '.tsx', '.js'],
  };
  return config;
}
