/**
 * Reading Repository(Stage 6-C,WP-A,§4)
 * - 接口 + FileSystem 生产实现 + InMemory 测试实现;
 * - 生产运行不得只依赖全局内存 Map;
 * - API/Service 不直接依赖具体 store。
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { VersionAudit } from './observability.js';

/** 通用 Reading 记录契约(WP-A 要求字段) */
export interface PlatformReadingRecord {
  readingId: string;
  methodId: string;
  chartId: string;
  engineVersion: string;
  schemaVersion: string;
  skillVersion: string;
  knowledgeVersion: string;
  createdAt: string;
  updatedAt: string;
  normalizedInput: Record<string, unknown>;
  chart: unknown;
  features: Record<string, unknown>;
  warnings: string[];
  verification: Record<string, unknown>;
  /** 版本审计(§WP-E):engine/schema/skill/knowledge/prompt/provider/model */
  versionAudit?: Partial<VersionAudit>;
  interpretation?: unknown;
  conversation: Array<{ messageId: string; role: 'user' | 'assistant'; content: string; featureIds?: string[]; evidenceRefs?: string[]; createdAt: string }>;
}

export interface PlatformInterpretationRecord {
  interpretationId: string;
  readingId: string;
  mode: string;
  model: string;
  featureIds: string[];
  evidenceRefs: string[];
  consistencyResult: boolean;
  createdAt: string;
  content: unknown;
  /** 版本审计(§WP-E):生成该解释所用 prompt/model/provider 版本 */
  versionAudit?: Partial<VersionAudit>;
}

export interface ReadingRepository {
  create(reading: PlatformReadingRecord): Promise<PlatformReadingRecord>;
  get(readingId: string): Promise<PlatformReadingRecord | null>;
  update(reading: PlatformReadingRecord): Promise<PlatformReadingRecord>;
  appendInterpretation(readingId: string, interp: PlatformInterpretationRecord): Promise<PlatformReadingRecord | null>;
  appendChatMessage(readingId: string, msg: PlatformReadingRecord['conversation'][number]): Promise<PlatformReadingRecord | null>;
  delete(readingId: string): Promise<boolean>;
}

/** InMemory 测试实现(开发/测试;生产不依赖) */
export class InMemoryReadingRepository implements ReadingRepository {
  protected readings = new Map<string, PlatformReadingRecord>();
  protected interpretations = new Map<string, PlatformInterpretationRecord>();
  async create(r: PlatformReadingRecord) { this.readings.set(r.readingId, r); return r; }
  async get(id: string) { return this.readings.get(id) ?? null; }
  async update(r: PlatformReadingRecord) { this.readings.set(r.readingId, r); return r; }
  async appendInterpretation(id: string, i: PlatformInterpretationRecord) {
    const r = this.readings.get(id);
    if (!r) return null;
    this.interpretations.set(i.interpretationId, i);
    r.interpretation = i.content;
    r.updatedAt = new Date().toISOString();
    return r;
  }
  async appendChatMessage(id: string, m: PlatformReadingRecord['conversation'][number]) {
    const r = this.readings.get(id);
    if (!r) return null;
    r.conversation.push(m);
    r.updatedAt = new Date().toISOString();
    return r;
  }
  async delete(id: string) {
    const ok = this.readings.delete(id);
    if (ok) { for (const [k, v] of this.interpretations) if (v.readingId === id) this.interpretations.delete(k); }
    return ok;
  }
  listInterpretations(readingId: string): PlatformInterpretationRecord[] {
    return [...this.interpretations.values()].filter((i) => i.readingId === readingId);
  }
}

/**
 * FileSystem 生产实现(§4:持久化恢复;无 DB 基础设施时文件存储;重启可恢复)。
 * 路径:<dataDir>/readings/<readingId>.json + interpretations/<readingId>/*.json
 * 隐私:不保存 birthPlaceLabel 自由文本(§WP-F:已得 lat/lon/tz 后无需保存)。
 */
export class FileSystemReadingRepository extends InMemoryReadingRepository {
  private baseDir: string;
  private interpDir: string;

  constructor(baseDir: string) {
    super();
    this.baseDir = baseDir;
    this.interpDir = join(baseDir, 'interpretations');
    mkdirSync(this.baseDir, { recursive: true });
    mkdirSync(this.interpDir, { recursive: true });
    this.loadAll();
  }

  private loadAll(): void {
    if (!existsSync(this.baseDir)) return;
    for (const f of readdirSync(this.baseDir)) {
      if (!f.endsWith('.json')) continue;
      try {
        const r = JSON.parse(readFileSync(join(this.baseDir, f), 'utf8')) as PlatformReadingRecord;
        this.readings.set(r.readingId, r);
      } catch { /* skip corrupt */ }
    }
    if (!existsSync(this.interpDir)) return;
    for (const d of readdirSync(this.interpDir)) {
      const dir = join(this.interpDir, d);
      try {
        for (const f of readdirSync(dir)) {
          if (!f.endsWith('.json')) continue;
          const i = JSON.parse(readFileSync(join(dir, f), 'utf8')) as PlatformInterpretationRecord;
          this.interpretations.set(i.interpretationId, i);
        }
      } catch { /* skip */ }
    }
  }

  private persist(r: PlatformReadingRecord): void {
    writeFileSync(join(this.baseDir, r.readingId + '.json'), JSON.stringify(r, null, 2), 'utf8');
  }

  async create(r: PlatformReadingRecord) { const out = await super.create(r); this.persist(out); return out; }
  async update(r: PlatformReadingRecord) { const out = await super.update(r); this.persist(out); return out; }
  async appendInterpretation(id: string, i: PlatformInterpretationRecord) {
    const out = await super.appendInterpretation(id, i);
    if (out) {
      this.persist(out);
      const dir = join(this.interpDir, id);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, i.interpretationId + '.json'), JSON.stringify(i, null, 2), 'utf8');
    }
    return out;
  }
  async appendChatMessage(id: string, m: PlatformReadingRecord['conversation'][number]) {
    const out = await super.appendChatMessage(id, m);
    if (out) this.persist(out);
    return out;
  }
  async delete(id: string) {
    const ok = await super.delete(id);
    if (ok) {
      const f = join(this.baseDir, id + '.json');
      if (existsSync(f)) rmSync(f, { force: true });
      const dir = join(this.interpDir, id);
      if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
    }
    return ok;
  }
}

/** 生成不可猜 ID(§23/§34) */
export function newReadingId(): string { return 'reading-' + randomUUID(); }
export function newChartId(method: string): string { return method + '-' + randomUUID().slice(0, 12); }
export function newInterpretationId(): string { return 'interp-' + randomUUID().slice(0, 12); }
export function newMessageId(): string { return 'msg-' + randomUUID().slice(0, 12); }