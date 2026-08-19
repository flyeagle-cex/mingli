/**
 * 通用 JSON 文件 Store(Stage 7-B,§7;复用 Stage 6-C FileSystem 模式,零依赖)
 * - 原子写(tmp + rename);每实体一文件;进程内读取缓存;
 * - 单实例部署前提(多实例共享存储见 Warning)。
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getServerEnv } from './env.js';

const cache = new Map<string, unknown>();
let base: string | null = null;

function dataPath(scope: string): string {
  if (!base) {
    base = join(process.cwd(), getServerEnv().dataDir);
    mkdirSync(base, { recursive: true });
  }
  const dir = join(base, scope);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface JsonStore<T extends { id: string }> {
  create(item: T): T;
  get(id: string): T | null;
  update(item: T): T;
  delete(id: string): boolean;
  list(): T[];
  /** JSONL append(analytics/errors/feedback 用) */
  appendLine(item: T): void;
  readLines(limit?: number): T[];
  clearForTest(): void;
}

export function createJsonStore<T extends { id: string }>(scope: string): JsonStore<T> {
  const dir = dataPath(scope);
  /** 文件系统安全 id(Windows 禁止 ':' 等字符) */
  const safeId = (id: string) => encodeURIComponent(id).replace(/%3A/g, '-').replace(/[<>"|?*]/g, '_');
  const fileOf = (id: string) => join(dir, safeId(id) + '.json');
  const load = (id: string): T | null => {
    const key = scope + '/' + id;
    if (cache.has(key)) return cache.get(key) as T;
    const p = fileOf(id);
    if (!existsSync(p)) return null;
    const v = JSON.parse(readFileSync(p, 'utf8')) as T;
    cache.set(key, v);
    return v;
  };
  const save = (v: T) => {
    const p = fileOf(v.id);
    const tmp = p + '.' + randomUUID() + '.tmp';
    writeFileSync(tmp, JSON.stringify(v));
    renameSync(tmp, p);
    cache.set(scope + '/' + v.id, v);
  };
  const linesFile = () => join(dataPath(scope), '_events.jsonl');
  return {
    create(item) { save(item); return item; },
    get: load,
    update(item) { save(item); return item; },
    delete(id) {
      const p = fileOf(id);
      if (!existsSync(p)) return false;
      try { renameSync(p, p + '.deleted-' + Date.now()); } catch { /* 保守:不硬删 */ }
      cache.delete(scope + '/' + id);
      return true;
    },
    list() {
      if (!existsSync(dir)) return [];
      return readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => load(f.slice(0, -5)))
        .filter((x): x is T => x !== null);
    },
    appendLine(item) {
      writeFileSync(linesFile(), JSON.stringify(item) + '\n', { flag: 'a' });
    },
    readLines(limit = 500) {
      const p = linesFile();
      if (!existsSync(p)) return [];
      const lines = readFileSync(p, 'utf8').trim().split(/\r?\n/).filter(Boolean);
      return lines.slice(-limit).map((l) => JSON.parse(l) as T).reverse();
    },
    clearForTest() {
      cache.clear();
      for (const f of readdirSync(dir)) {
        try { renameSync(join(dir, f), join(dir, f + '.bak')); } catch { /* noop */ }
      }
    },
  };
}
