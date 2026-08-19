/**
 * Stage 7-J,§26:基础 sitemap(文化/工具公开页;不含 /account /admin /share 私密路径)
 */
import type { MetadataRoute } from 'next';
import { ALL_PRODUCT_METHODS } from '@/config/methods';

const BASE = process.env.SITE_URL ?? 'http://localhost:3199';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE + '/', lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: BASE + '/east', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: BASE + '/west', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: BASE + '/about', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];
  const methodPages: MetadataRoute.Sitemap = ALL_PRODUCT_METHODS.map((m) => ({
    url: BASE + '/method/' + m.slug,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));
  return [...staticPages, ...methodPages];
}
