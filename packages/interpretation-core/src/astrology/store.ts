/**
 * Astrology Reading Store(Stage 6-B,§23/§55)
 * - 内存存储(开发期临时;重启失效);chartId 不可猜;
 * - 保存 chart + features + evidence + interpretation + conversation;
 * - 计算一次,复用多次(§54)。
 */
import { randomUUID } from 'node:crypto';
import type { AstrologyChartData, AstrologyFeatureSet, AstrologyEvidenceItem, AstrologyInterpretation } from '@fate-platform/schemas';
import type { FortuneChart } from '@fate-platform/schemas';

export interface AstrologyReadingRecord {
  readingId: string;
  chartId: string;
  method: 'astrology';
  createdAt: string;
  lastActiveAt: string;
  input: Record<string, unknown>;
  chart: FortuneChart<AstrologyChartData>;
  features: AstrologyFeatureSet;
  evidence: AstrologyEvidenceItem[];
  interpretation?: AstrologyInterpretation;
  conversation: Array<{ role: 'user' | 'assistant'; content: string; createdAt: string }>;
  warnings: string[];
}

const TTL_MS = 60 * 60 * 1000;

class AstrologyStore {
  private readings = new Map<string, { r: AstrologyReadingRecord; expiresAt: number }>();

  create(input: Omit<AstrologyReadingRecord, 'readingId' | 'chartId' | 'createdAt' | 'lastActiveAt' | 'conversation'>): AstrologyReadingRecord {
    const now = new Date().toISOString();
    const r: AstrologyReadingRecord = {
      ...input,
      readingId: randomUUID(),
      chartId: 'ast-' + randomUUID().slice(0, 12),
      createdAt: now,
      lastActiveAt: now,
      conversation: [],
    };
    this.readings.set(r.readingId, { r, expiresAt: Date.now() + TTL_MS });
    return r;
  }

  get(readingId: string): AstrologyReadingRecord | null {
    const e = this.readings.get(readingId);
    if (!e) return null;
    if (Date.now() > e.expiresAt) { this.readings.delete(readingId); return null; }
    e.expiresAt = Date.now() + TTL_MS;
    e.r.lastActiveAt = new Date().toISOString();
    return e.r;
  }

  getByChartId(chartId: string): AstrologyReadingRecord | null {
    for (const [, e] of this.readings) if (e.r.chartId === chartId) return e.r;
    return null;
  }
}

const GLOBAL_KEY = '__FATE_ASTROLOGY_READINGS__';
declare global {
  // eslint-disable-next-line no-var
  var __FATE_ASTROLOGY_READINGS__: AstrologyStore | undefined;
}

export function getAstrologyStore(): AstrologyStore {
  const existing = globalThis[GLOBAL_KEY];
  if (existing) return existing;
  const store = new AstrologyStore();
  globalThis[GLOBAL_KEY] = store;
  return store;
}

export const globalAstrologyStore = getAstrologyStore();
