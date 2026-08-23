/**
 * Stage 8-G.9(§35):sitemap —— 仅公开可索引页面:
 * 首页/东/西/关于 + 5 个 production 方法页 + 学习中心(学习中心/5 个方法学习/术语表/全部概念页)。
 * 不含:coming-soon 方法页(占位)、/account /admin /api /share /pricing(冻结)/login/register。
 */
import type { MetadataRoute } from 'next';
import { PRODUCTION_METHODS } from '@/config/methods';
import { LEARN_METHODS, listKnowledgeEntries } from '@/server/knowledge-index';

// 与 canonical 权威一致:APP_URL 优先(metadataBase 同源);SITE_URL 仅作遗留回退
const BASE = process.env.APP_URL ?? process.env.SITE_URL ?? 'http://localhost:3199';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE + '/', lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: BASE + '/east', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: BASE + '/west', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: BASE + '/learn', lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: BASE + '/learn/glossary', lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: BASE + '/about', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];
  const methodPages: MetadataRoute.Sitemap = PRODUCTION_METHODS.map((m) => ({
    url: BASE + '/method/' + m.slug,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));
  const learnHubPages: MetadataRoute.Sitemap = LEARN_METHODS.map((m) => ({
    url: BASE + '/learn/' + m.id,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));
  const conceptPages: MetadataRoute.Sitemap = listKnowledgeEntries().map((e) => ({
    url: BASE + '/learn/' + e.method + '/' + e.slug,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.6,
  }));
  return [...staticPages, ...methodPages, ...learnHubPages, ...conceptPages];
}
