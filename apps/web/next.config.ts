import type { NextConfig } from 'next';
import { webpackConfig } from './webpack.config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  /** 从 workspace 源直接编译 @fate-platform/ui */
  transpilePackages: ['@fate-platform/ui', '@fate-platform/schemas'],
  /** Stage 8-B:pg/redis 保持 Node 运行时外部依赖(不打包进 server bundle) */
  serverExternalPackages: ['pg', 'redis', '@redis/client', '@redis/bloom', '@redis/graph', '@redis/json', '@redis/search', '@redis/time-series'],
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
          // CSP 由 middleware 动态注入(nonce;Stage 8-A.8);此处不重复设置避免冲突
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
      {
        // Stage 8-G(§31/§32):公开可索引路径白名单;share 移出(默认 NOINDEX,§104)
        source: '/(east|west|about|learn|learn/.+|method/[^/]+|privacy|terms)',
        headers: [{ key: 'X-Robots-Tag', value: 'index' }],
      },
      {
        // 首页根路径单独列白(避免任何 path 匹配歧义,§9 P0)
        source: '/',
        headers: [{ key: 'X-Robots-Tag', value: 'index' }],
      },
    ];
  },
  webpack: webpackConfig,
};

export default nextConfig;
