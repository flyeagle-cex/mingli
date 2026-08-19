/**
 * Stage 7-J,§27:robots —— 私密/账户/后台页面禁止索引
 */
import type { MetadataRoute } from 'next';

const BASE = process.env.SITE_URL ?? 'http://localhost:3199';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/' },
      { userAgent: '*', disallow: ['/account/', '/admin', '/login', '/register', '/api/'] },
    ],
    sitemap: BASE + '/sitemap.xml',
  };
}
