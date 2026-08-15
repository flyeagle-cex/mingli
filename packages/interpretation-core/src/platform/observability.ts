/**
 * Platform Observability(Stage 6-C,WP-E,§4)
 * - requestId 关联;structured events;版本审计;禁止 secrets。
 */
import { randomUUID } from 'node:crypto';

export interface VersionAudit {
  engine: string;
  schema: string;
  skill: string;
  prompt: string;
  knowledge: string;
  provider: string;
  model: string;
}

export interface TimingAudit {
  calculatorMs?: number;
  featureMs?: number;
  evidenceMs?: number;
  modelMs?: number;
  totalMs: number;
}

export interface PlatformEvent {
  requestId: string;
  event: string;
  ts: string;
  readingId?: string;
  interpretationId?: string;
  messageId?: string;
  level: 'info' | 'warn' | 'error';
  data?: Record<string, unknown>;
}

export type PlatformEventSink = (event: PlatformEvent) => void;

/** 默认 sink:console(结构化单行;不输出 secrets;开发期) */
export const consoleSink: PlatformEventSink = (e) => {
  const line = JSON.stringify(e);
  if (e.level === 'error') console.error('[platform] ' + line);
  else if (e.level === 'warn') console.warn('[platform] ' + line);
  else console.log('[platform] ' + line);
};

/** 观测器:关联 requestId + 时间审计 */
export class PlatformObserver {
  readonly requestId: string;
  private sink: PlatformEventSink;
  private timings: Partial<TimingAudit> = {};
  private startedAt: number;

  constructor(sink: PlatformEventSink = consoleSink) {
    this.requestId = 'req-' + randomUUID().slice(0, 12);
    this.sink = sink;
    this.startedAt = Date.now();
  }

  /** 记录阶段耗时 */
  mark(phase: keyof TimingAudit): void {
    this.timings[phase] = Date.now() - this.startedAt;
  }

  emit(event: Omit<PlatformEvent, 'requestId' | 'ts'>): void {
    this.sink({ ...event, requestId: this.requestId, ts: new Date().toISOString() });
  }

  timing(): TimingAudit {
    return { ...this.timings, totalMs: Date.now() - this.startedAt } as TimingAudit;
  }

  /** 脱敏:从对象中移除 secrets 字段 */
  static redact(data: Record<string, unknown>): Record<string, unknown> {
    const SECRET_KEYS = ['apiKey', 'api_key', 'authorization', 'cookie', 'connectionString', 'password', 'token', 'secret', 'prompt'];
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (SECRET_KEYS.some((s) => k.toLowerCase().includes(s.toLowerCase()))) { out[k] = '[REDACTED]'; continue; }
      if (v && typeof v === 'object') out[k] = Array.isArray(v) ? v.map((x) => (x && typeof x === 'object' ? PlatformObserver.redact(x as Record<string, unknown>) : x)) : PlatformObserver.redact(v as Record<string, unknown>);
      else out[k] = v;
    }
    return out;
  }
}

export const PLATFORM_EVENTS = {
  READING_CREATE_START: 'reading.create.start',
  READING_CREATE_SUCCESS: 'reading.create.success',
  READING_CREATE_REJECTED: 'reading.create.rejected',
  INTERPRET_START: 'interpret.start',
  INTERPRET_SUCCESS: 'interpret.success',
  INTERPRET_FAILED: 'interpret.failed',
  CHAT_START: 'chat.start',
  CHAT_SUCCESS: 'chat.success',
  CHAT_FAILED: 'chat.failed',
  EVIDENCE_RETRIEVE: 'evidence.retrieve',
  CONSISTENCY_PASS: 'consistency.pass',
  CONSISTENCY_FAIL: 'consistency.fail',
  PROVIDER_TIMEOUT: 'provider.timeout',
  PROVIDER_ERROR: 'provider.error',
} as const;
