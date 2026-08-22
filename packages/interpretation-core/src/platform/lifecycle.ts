/**
 * Reading Lifecycle Service(Stage 6-C,WP-B,§4)
 * 公共 orchestration:create/get/interpret/chat/delete;
 * - Route 只处理 HTTP/validation/serialization;业务在 service;
 * - graceful degradation:Calculator 成功但 AI 失败 → Chart 保留;
 * - timeout/retry/rate-limit。
 */
import type { ReadingRepository, PlatformReadingRecord, PlatformInterpretationRecord } from './repository.js';
import { newReadingId, newChartId, newInterpretationId, newMessageId } from './repository.js';
import { getMethodRuntime } from './method-registry.js';
import { PlatformObserver, PLATFORM_EVENTS } from './observability.js';
import { PlatformErrorImpl, isRetryable, isDeterministicRejection } from './errors.js';

export interface CreateReadingOptions {
  methodId: string;
  input: Record<string, unknown>;
  repository: ReadingRepository;
  observer?: PlatformObserver;
  question?: string;
  modelTimeoutMs?: number;
}

/** 有界 retry(只重试瞬时错误;默认 1 次) */
export async function withBoundedRetry<T>(fn: () => Promise<T>, opts: { retryable: boolean; maxRetries?: number; onRetry?: () => void }): Promise<T> {
  const max = opts.retryable ? (opts.maxRetries ?? 1) : 0;
  let attempt = 0;
  for (;;) {
    try { return await fn(); }
    catch (e) {
      if (attempt >= max) throw e;
      const err = e as Error;
      const code = (err as { code?: string }).code;
      // 只重试瞬时错误;deterministic rejection 绝不重试
      if (code && (isDeterministicRejection(code as never) || !isRetryable(code as never))) throw e;
      attempt++;
      opts.onRetry?.();
    }
  }
}

/** 创建 Reading(Calculator 成功即返回;interpret 失败不丢 chart) */
export async function createReading(opts: CreateReadingOptions): Promise<PlatformReadingRecord> {
  const observer = opts.observer ?? new PlatformObserver();
  const runtime = getMethodRuntime(opts.methodId);
  if (!runtime) throw new PlatformErrorImpl({ code: 'METHOD_NOT_FOUND', message: 'Method 未注册: ' + opts.methodId, status: 404 });
  observer.emit({ event: PLATFORM_EVENTS.READING_CREATE_START, level: 'info', data: { methodId: opts.methodId } });
  try {
    const chartOut = await runtime.createChart(opts.input, observer);
    observer.mark('calculatorMs');
    observer.emit({ event: PLATFORM_EVENTS.EVIDENCE_RETRIEVE, level: 'info', data: { methodId: opts.methodId } });
    const now = new Date().toISOString();
    // data minimization(§WP-F):自由文本出生地(lat/lon/tz 已得)不持久化
    const normalizedInput = { ...opts.input } as Record<string, unknown>;
    delete normalizedInput.birthPlaceLabel;
    const reading: PlatformReadingRecord = {
      readingId: newReadingId(),
      methodId: opts.methodId,
      chartId: chartOut.chartId,
      engineVersion: chartOut.engineVersion,
      schemaVersion: chartOut.schemaVersion,
      skillVersion: chartOut.skillVersion ?? '',
      knowledgeVersion: chartOut.knowledgeVersion ?? '',
      versionAudit: {
        engine: chartOut.engineVersion,
        schema: chartOut.schemaVersion,
        skill: chartOut.skillVersion ?? '',
        knowledge: chartOut.knowledgeVersion ?? '',
        prompt: chartOut.promptVersion ?? '',
      },
      createdAt: now,
      updatedAt: now,
      normalizedInput,
      chart: chartOut.chart,
      features: chartOut.features,
      warnings: chartOut.warnings,
      verification: chartOut.verification,
      conversation: [],
    };
    await opts.repository.create(reading);
    observer.emit({ event: PLATFORM_EVENTS.READING_CREATE_SUCCESS, level: 'info', readingId: reading.readingId, data: { methodId: opts.methodId } });
    // 可选:同步 interpret(question 提供时);失败不丢 chart
    if (opts.question) {
      try {
        await interpretReading({ reading, repository: opts.repository, question: opts.question, observer, modelTimeoutMs: opts.modelTimeoutMs });
      } catch (e) {
        observer.emit({ event: PLATFORM_EVENTS.INTERPRET_FAILED, level: 'warn', readingId: reading.readingId, data: { error: String((e as Error).message).slice(0, 120) } });
      }
    }
    return reading;
  } catch (e) {
    observer.emit({ event: PLATFORM_EVENTS.READING_CREATE_REJECTED, level: 'error', data: { error: String((e as Error).message).slice(0, 120) } });
    throw e;
  }
}

export interface InterpretReadingOptions {
  reading: PlatformReadingRecord;
  repository: ReadingRepository;
  question?: string;
  mode?: string;
  /** Stage 6-K:专题 id(general/study/career/wealth/relationship;透传给 runtime) */
  topic?: string;
  observer?: PlatformObserver;
  modelTimeoutMs?: number;
}

/** 解释(同一 chart;超时 → MODEL_TIMEOUT;失败保留 reading) */
export async function interpretReading(opts: InterpretReadingOptions): Promise<PlatformReadingRecord> {
  const observer = opts.observer ?? new PlatformObserver();
  const runtime = getMethodRuntime(opts.reading.methodId);
  if (!runtime) throw new PlatformErrorImpl({ code: 'METHOD_NOT_FOUND', message: 'Method 未注册', status: 404 });
  observer.emit({ event: PLATFORM_EVENTS.INTERPRET_START, level: 'info', readingId: opts.reading.readingId });
  const timeoutMs = opts.modelTimeoutMs ?? 60000;
  let result: { interpretation: unknown; evidenceRefs: string[]; featureIds: string[]; consistencyResult: boolean; model: string; provider?: string; skillVersion?: string; knowledgeVersion?: string; promptVersion?: string; usage?: { promptTokens: number; completionTokens: number; totalTokens: number } } | null = null;
  try {
    result = await withTimeout(
      () => runtime.interpret({ reading: opts.reading, question: opts.question, mode: opts.mode, topic: opts.topic }, observer),
      timeoutMs,
      new PlatformErrorImpl({ code: 'MODEL_TIMEOUT', message: '模型调用超时(' + timeoutMs + 'ms)', status: 504, retryable: true }),
    );
  } catch (e) {
    const err = e as { code?: string };
    if (err.code === 'MODEL_TIMEOUT') observer.emit({ event: PLATFORM_EVENTS.PROVIDER_TIMEOUT, level: 'warn', readingId: opts.reading.readingId });
    else observer.emit({ event: PLATFORM_EVENTS.PROVIDER_ERROR, level: 'error', readingId: opts.reading.readingId });
    throw e; // 上层(route)捕获;reading 保留(§WP-D graceful degradation)
  }
  // consistency guard:失败的解释绝不被持久化/当作正常 interpretation(§E2E-08)
  if (!result.consistencyResult) {
    observer.mark('modelMs');
    observer.emit({
      event: PLATFORM_EVENTS.CONSISTENCY_FAIL,
      level: 'error',
      readingId: opts.reading.readingId,
      data: { consistency: false, evidenceRefs: result.evidenceRefs.length, featureIds: result.featureIds.length, usage: result.usage ?? null },
    });
    throw new PlatformErrorImpl({ code: 'CONSISTENCY_FAILED', message: '解释与盘面事实冲突,未作为正常解释输出', status: 422 });
  }
  const interpRecord: PlatformInterpretationRecord = {
    interpretationId: newInterpretationId(),
    readingId: opts.reading.readingId,
    mode: opts.mode ?? 'concise',
    model: result.model,
    featureIds: result.featureIds,
    evidenceRefs: result.evidenceRefs,
    consistencyResult: result.consistencyResult,
    createdAt: new Date().toISOString(),
    content: result.interpretation,
    versionAudit: {
      engine: opts.reading.engineVersion,
      schema: opts.reading.schemaVersion,
      skill: result.skillVersion ?? opts.reading.skillVersion ?? '',
      knowledge: result.knowledgeVersion ?? opts.reading.knowledgeVersion ?? '',
      prompt: result.promptVersion ?? '',
      provider: result.provider ?? '',
      model: result.model,
    },
  };
  const updated = await opts.repository.appendInterpretation(opts.reading.readingId, interpRecord);
  if (!updated) throw new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在', status: 404 });
  observer.mark('modelMs');
  observer.emit({
    event: PLATFORM_EVENTS.INTERPRET_SUCCESS,
    level: 'info',
    readingId: opts.reading.readingId, interpretationId: interpRecord.interpretationId,
    data: { consistency: true, evidenceRefs: result.evidenceRefs.length, featureIds: result.featureIds.length, usage: result.usage ?? null },
  });
  return updated;
}

export interface ChatReadingOptions {
  reading: PlatformReadingRecord;
  repository: ReadingRepository;
  question: string;
  /** Stage 6-K:当前专题上下文(透传给 runtime chat) */
  topic?: string;
  observer?: PlatformObserver;
  modelTimeoutMs?: number;
}

/** 追问(同一 readingId;不重排;query-aware evidence) */
export async function chatWithReading(opts: ChatReadingOptions): Promise<PlatformReadingRecord> {
  const observer = opts.observer ?? new PlatformObserver();
  const runtime = getMethodRuntime(opts.reading.methodId);
  if (!runtime) throw new PlatformErrorImpl({ code: 'METHOD_NOT_FOUND', message: 'Method 未注册', status: 404 });
  observer.emit({ event: PLATFORM_EVENTS.CHAT_START, level: 'info', readingId: opts.reading.readingId });
  let out: { message: string; evidenceRefs: string[]; featureIds: string[]; usage?: { promptTokens: number; completionTokens: number; totalTokens: number } };
  try {
    out = await withTimeout(
      () => runtime.chat({ reading: opts.reading, question: opts.question }, observer),
      opts.modelTimeoutMs ?? 60000,
      new PlatformErrorImpl({ code: 'MODEL_TIMEOUT', message: '模型调用超时', status: 504, retryable: true }),
    );
  } catch (e) {
    observer.emit({ event: PLATFORM_EVENTS.CHAT_FAILED, level: 'error', readingId: opts.reading.readingId, data: { error: String((e as Error).message).slice(0, 120) } });
    throw e;
  }
  const msg = {
    messageId: newMessageId(),
    role: 'assistant' as const,
    content: out.message,
    featureIds: out.featureIds,
    evidenceRefs: out.evidenceRefs,
    createdAt: new Date().toISOString(),
  };
  const updated = await opts.repository.appendChatMessage(opts.reading.readingId, msg);
  if (!updated) throw new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在', status: 404 });
  observer.emit({ event: PLATFORM_EVENTS.CHAT_SUCCESS, level: 'info', readingId: opts.reading.readingId, messageId: msg.messageId, data: { evidenceRefs: msg.evidenceRefs.length, usage: out.usage ?? null } });
  return updated;
}

export async function getReading(repository: ReadingRepository, readingId: string): Promise<PlatformReadingRecord | null> {
  return repository.get(readingId);
}

export async function deleteReading(repository: ReadingRepository, readingId: string): Promise<boolean> {
  return repository.delete(readingId);
}

/** 简单 timeout 包装 */
export function withTimeout<T>(fn: () => Promise<T>, ms: number, timeoutError: Error): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(timeoutError), ms);
    fn().then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
}