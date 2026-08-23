/**
 * Stage 8-F(§89-§92)知识索引 —— 只读取仓库内已审校知识条目(knowledge 目录下各方法 entries),
 * 绝不生成新命理内容;不足处由页面标 CONTENT_REQUIRED。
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
  fileName: string;
}

const METHODS: Array<{ id: string; label: string }> = [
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

let cached: LearnEntry[] | null = null;

/** 全量知识条目索引(仅 status != draft;reviewed/verified 才展示,§92) */
export function listKnowledgeEntries(): LearnEntry[] {
  if (cached) return cached;
  const base = knowledgeBase();
  const out: LearnEntry[] = [];
  if (!base) {
    cached = out;
    return out;
  }
  for (const m of METHODS) {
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
          summary: sections.summary.slice(0, 220),
          fileName: file.split(/[\\/]/).pop() ?? '',
        });
      } catch {
        /* 单条解析失败不影响索引 */
      }
    }
  }
  cached = out;
  return out;
}

export function knowledgeEntryCountByMethod(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of listKnowledgeEntries()) counts[e.method] = (counts[e.method] ?? 0) + 1;
  return counts;
}

export { METHODS as LEARN_METHODS };
