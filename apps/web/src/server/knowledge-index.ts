/**
 * Stage 8-G(§10-§25)知识内容索引 —— 学习中心的数据源。
 * 只读取仓库内已审校知识条目(knowledge/<method>/entries),绝不生成新命理内容;
 * 公开教育内容 ≠ 生产 Rule DB(§124):页面只渲染 Summary/Cautions/tags,不渲染 Rules/Professional。
 * 运行环境:服务端(repo checkout);知识目录不在构建产物内。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseFrontmatter, parseBodySections } from '@fate-platform/knowledge-core';

export interface LearnEntry {
  method: string;
  topic: string;
  title: string;
  status: string;
  summary: string;
  cautions: string[];
  tags: string[];
  /** URL slug:entries 相对路径去目录('/'→'-'),小写稳定(§29) */
  slug: string;
  fileName: string;
}

export interface LearnEntryDetail extends LearnEntry {
  fullSummary: string;
}

export const LEARN_METHODS: Array<{ id: string; label: string }> = [
  { id: 'bazi', label: '八字' },
  { id: 'liuren', label: '大六壬' },
  { id: 'meihua', label: '梅花易数' },
  { id: 'astrology', label: '西洋占星' },
  { id: 'tarot', label: '塔罗' },
];

function knowledgeBase(): string | null {
  const candidates = [
    join(process.cwd(), 'knowledge'),
    join(process.cwd(), '..', 'knowledge'),
    join(process.cwd(), '..', '..', 'knowledge'),
  ];
  for (const c of candidates) {
    if (existsSync(join(c, 'README.md')) || existsSync(join(c, 'bazi'))) return c;
  }
  return null;
}

function collectMarkdown(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) collectMarkdown(p, out);
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

function toSlug(entriesDir: string, file: string): string {
  const rel = file.slice(entriesDir.length + 1).replace(/\.md$/, '');
  return rel.split(/[\\/]/).map((s) => s.trim().toLowerCase()).filter(Boolean).join('-');
}

let cached: LearnEntry[] | null = null;

/** 全量知识条目索引(仅 status != draft;reviewed/verified 才展示,§95) */
export function listKnowledgeEntries(): LearnEntry[] {
  if (cached) return cached;
  const base = knowledgeBase();
  const out: LearnEntry[] = [];
  if (!base) { cached = out; return out; }
  for (const m of LEARN_METHODS) {
    const entriesDir = join(base, m.id, 'entries');
    if (!existsSync(entriesDir)) continue;
    for (const file of collectMarkdown(entriesDir)) {
      try {
        const md = readFileSync(file, 'utf8');
        const { meta, body } = parseFrontmatter(md);
        const status = typeof meta.status === 'string' ? meta.status.toLowerCase() : '';
        if (status === 'draft') continue;
        const title = typeof meta.title === 'string' ? meta.title : '';
        if (!title) continue;
        const sections = parseBodySections(body);
        out.push({
          method: m.id,
          topic: typeof meta.topic === 'string' ? meta.topic : '其他',
          title,
          status: status || 'unknown',
          summary: sections.summary.slice(0, 240),
          cautions: sections.cautions.slice(0, 4),
          tags: Array.isArray(meta.tags) ? meta.tags.slice(0, 6) : [],
          slug: toSlug(entriesDir, file),
          fileName: file.split(/[\\/]/).pop() ?? '',
        });
      } catch { /* 单条解析失败不影响索引 */ }
    }
  }
  cached = out;
  return out;
}

export function getKnowledgeEntry(method: string, slug: string): LearnEntry | null {
  return listKnowledgeEntries().find((e) => e.method === method && e.slug === slug) ?? null;
}

export function listEntriesByMethod(method: string): LearnEntry[] {
  return listKnowledgeEntries().filter((e) => e.method === method);
}

export function listRelatedEntries(entry: LearnEntry, limit = 4): LearnEntry[] {
  return listKnowledgeEntries()
    .filter((e) => e.method === entry.method && e.slug !== entry.slug)
    .sort((a, b) => (a.topic === entry.topic ? -1 : 1) - (b.topic === entry.topic ? -1 : 1))
    .slice(0, limit);
}

export function methodEntryCount(method: string): number {
  return listKnowledgeEntries().filter((e) => e.method === method).length;
}
