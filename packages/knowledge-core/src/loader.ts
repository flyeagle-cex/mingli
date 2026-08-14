/**
 * KnowledgeBase:加载来源注册 + 知识条目(Markdown+frontmatter),建立内存索引。
 * 纯 TS;无数据库;内容版本控制于 knowledge/bazi。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseKnowledgeEntryFile, VALID_TOPICS } from './frontmatter.js';
import type { KnowledgeEntry, KnowledgeSource, SourceStatus } from './types.js';

const DEFAULT_BASE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  'knowledge',
  'bazi',
);

export interface KnowledgeBaseOptions {
  /** 知识根目录(默认 <repo>/knowledge/bazi) */
  baseDir?: string;
}

function parseSourcesTable(md: string): KnowledgeSource[] {
  const out: KnowledgeSource[] = [];
  for (const line of md.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());
    if (cells.length < 7 || cells[0].startsWith('---') || cells[0] === 'id') continue;
    const [id, title, type, license, copyrightStatus, status, allowedUsage, checkedAt = '', ...rest] = cells;
    out.push({
      id,
      title,
      type,
      license,
      copyrightStatus,
      status: status as SourceStatus,
      allowedUsage: allowedUsage.split(',').map((s) => s.trim()).filter(Boolean),
      checkedAt,
      notes: rest.join('|').trim() || undefined,
    });
  }
  return out;
}

function collectMarkdown(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) collectMarkdown(full, out);
    else if (name.endsWith('.md')) out.push(full);
  }
  return out;
}

export class KnowledgeBase {
  readonly entries: Map<string, KnowledgeEntry> = new Map();
  readonly sources: Map<string, KnowledgeSource> = new Map();
  readonly baseDir: string;
  readonly loadWarnings: string[] = [];

  constructor(options: KnowledgeBaseOptions = {}) {
    this.baseDir = options.baseDir ?? DEFAULT_BASE;
    this.loadSources();
    this.loadEntries();
  }

  private loadSources(): void {
    const file = join(this.baseDir, 'SOURCES.md');
    if (!existsSync(file)) {
      this.loadWarnings.push(`SOURCES.md 不存在于 ${this.baseDir}`);
      return;
    }
    for (const s of parseSourcesTable(readFileSync(file, 'utf8'))) this.sources.set(s.id, s);
  }

  private loadEntries(): void {
    const entriesDir = join(this.baseDir, 'entries');
    if (!existsSync(entriesDir)) {
      this.loadWarnings.push(`entries/ 不存在于 ${this.baseDir}`);
      return;
    }
    for (const file of collectMarkdown(entriesDir)) {
      try {
        const entry = parseKnowledgeEntryFile(readFileSync(file, 'utf8'), file);
        if (this.entries.has(entry.id)) this.loadWarnings.push(`重复条目 ID:${entry.id}`);
        this.entries.set(entry.id, entry);
      } catch (e) {
        this.loadWarnings.push(`解析失败 ${file}:${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  getKnowledgeById(id: string): KnowledgeEntry | undefined {
    return this.entries.get(id);
  }

  getKnowledgeByIds(ids: string[]): KnowledgeEntry[] {
    const out: KnowledgeEntry[] = [];
    for (const id of ids) {
      const e = this.entries.get(id);
      if (e) out.push(e);
    }
    return out;
  }

  searchKnowledge(opts: {
    method?: string;
    topic?: string;
    tags?: string[];
    status?: string[];
    excludeDraft?: boolean;
    limit?: number;
  }): KnowledgeEntry[] {
    let out = [...this.entries.values()];
    if (opts.method) out = out.filter((e) => e.method === opts.method);
    if (opts.topic) out = out.filter((e) => e.topic === opts.topic);
    if (opts.tags && opts.tags.length) {
      out = out.filter((e) => opts.tags!.some((t) => e.tags.includes(t)));
    }
    if (opts.status && opts.status.length) out = out.filter((e) => opts.status!.includes(e.status));
    if (opts.excludeDraft) out = out.filter((e) => e.status !== 'draft');
    out.sort((a, b) => a.id.localeCompare(b.id));
    if (opts.limit && opts.limit > 0) out = out.slice(0, opts.limit);
    return out;
  }

  getSource(id: string): KnowledgeSource | undefined {
    return this.sources.get(id);
  }
}

export { DEFAULT_BASE, VALID_TOPICS };