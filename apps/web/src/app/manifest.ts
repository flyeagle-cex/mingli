/**
 * Stage 7-J,§28:PWA manifest(SVG icon;不缓存私有 API)
 */
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'fate-platform — 东方观命 · 西方观星',
    short_name: 'fate-platform',
    description: '传统文化、历史思想与互动娱乐探索工具。',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf7f2',
    theme_color: '#1f2937',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
