/**
 * 最小 frontmatter + Markdown 分节解析器(零依赖)
 * 支持本项目知识条目格式:--- frontmatter --- + ## Summary/Professional/Rules/Cautions。
 */
import type { KnowledgeEntry } from './types.js';

interface ParsedMeta {
  [key: string]: string | string[];
}

function parseScalarOrList(value: string): string | string[] {
  const v = value.trim();
  if (v.startsWith('[') && v.endsWith(']')) {
    return v
      .slice(1, -1)
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean);
  }
  return v.replace(/^['"]|['"]$/g, '');
}

export function parseFrontmatter(md: string): { meta: ParsedMeta; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(md);
  if (!m) return { meta: {}, body: md };
  const meta: ParsedMeta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (value.length > 0) meta[key] = parseScalarOrList(value);
  }
  return { meta, body: md.slice(m[0].length) };
}

export interface ParsedBody {
  summary: string;
  professional?: string;
  rules: string[];
  cautions: string[];
}

export function parseBodySections(body: string): ParsedBody {
  const out: ParsedBody = { summary: '', rules: [], cautions: [] };
  const sections: Record<string, string[]> = {};
  let current: string | null = null;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const h = /^##\s+(.+)$/.exec(line.trim());
    if (h) {
      current = h[1].trim().toLowerCase();
      sections[current] = [];
      continue;
    }
    if (current) sections[current].push(line);
  }
  const text = (k: string) => sections[k]?.join('\n').trim() ?? '';
  out.summary = text('summary');
  out.professional = text('professional') || undefined;
  out.rules = (sections.rules ?? []).filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
  out.cautions = (sections.cautions ?? []).filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
  return out;
}

const VALID_TOPICS = new Set([
  'basics', 'stems', 'branches', 'wuxing', 'shishen', 'relations', 'calendar', 'dayun', 'relationship',
  // Stage 6-B:astrology topics
  'planets', 'signs', 'houses', 'angles', 'aspects', 'synthesis',
]);

/** 由 Markdown 文件内容构造 KnowledgeEntry(解析失败抛错,便于验证脚本发现) */
export function parseKnowledgeEntryFile(md: string, fallbackId: string): KnowledgeEntry {
  const { meta, body } = parseFrontmatter(md);
  const sections = parseBodySections(body);
  const id = typeof meta.id === 'string' ? meta.id : fallbackId;
  const method = typeof meta.method === 'string' ? meta.method : 'bazi';
  const topic = typeof meta.topic === 'string' ? meta.topic : 'basics';
  const title = typeof meta.title === 'string' ? meta.title : id;
  const status = (typeof meta.status === 'string' ? meta.status : 'draft') as KnowledgeEntry['status'];
  const tags = Array.isArray(meta.tags) ? (meta.tags as string[]) : [];
  const sources = Array.isArray(meta.sources) ? (meta.sources as string[]) : [];
  if (!sections.summary) throw new Error(`knowledge entry ${id}: summary 为空`);
  return {
    id,
    method,
    topic,
    title,
    status,
    tags,
    sources,
    summary: sections.summary,
    professionalExplanation: sections.professional,
    rules: sections.rules,
    cautions: sections.cautions,
  };
}

export { VALID_TOPICS };