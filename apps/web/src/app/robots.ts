/**
 * Stage 7-J,§27:robots —— 私密/账户/后台页面禁止索引
 */
import type { MetadataRoute } from 'next';

// 与 canonical 权威一致:APP_URL 优先(metadataBase 同源);SITE_URL 仅作遗留回退
const BASE = process.env.APP_URL ?? process.env.SITE_URL ?? 'http://localhost:3199';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/' },
      // §31/§34:私密/账户/后台/分享/冻结页禁止抓取(robots ≠ security,授权仍靠服务端)
      { userAgent: '*', disallow: ['/account/', '/admin', '/login', '/register', '/api/', '/share/', '/pricing'] },
    ],
    sitemap: BASE + '/sitemap.xml',
  };
}
