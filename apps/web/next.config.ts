import type { NextConfig } from 'next';
import { webpackConfig } from './webpack.config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  /** 从 workspace 源直接编译 @fate-platform/ui */
  transpilePackages: ['@fate-platform/ui', '@fate-platform/schemas'],
  /**
   * 沙箱兼容(生产部署可移除):
   * - workerThreads:页面数据收集阶段的 jest-worker 用内存通信,避免命名管道 spawn(EPERM)
   * - webpackBuildWorker:false:webpack 编译在主进程内执行
   * - lint/typecheck 在构建时跳过,由独立的 npm run lint / typecheck 覆盖
   */
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    workerThreads: true,
    webpackBuildWorker: false,
  },
  webpack: webpackConfig,
};

export default nextConfig;
