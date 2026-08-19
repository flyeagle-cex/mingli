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
  /** Stage 7-K,§29:安全响应头(MVP;CSP 允许 inline 以兼容当前打包,见 Warnings) */
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
      {
        source: '/(east|west|about|method/[^/]+|$|share/[^/]+)',
        headers: [{ key: 'X-Robots-Tag', value: 'index' }],
      },
    ];
  },
  webpack: webpackConfig,
};

export default nextConfig;
