/**
 * Method Registry(Stage 6-C,WP-B,§4)
 * 统一 Method Runtime contract;astrology 迁移;不做第二种真实 Method。
 */
import type { ReadingRepository, PlatformReadingRecord } from './repository.js';
import type { PlatformObserver } from './observability.js';
import type { ProviderUsage } from '../provider.js';

/** 方法能力声明(与 Capability Matrix 一致,§74) */
export interface MethodCapabilities {
  calculator: boolean;
  knowledge: boolean;
  interpretation: boolean;
  chat: boolean;
}

/**
 * MethodRuntime contract(§WP-B):每个 Method 实现自己的 chart 计算与解释。
 * 不强制共用 chart 内部结构/feature 字段(§4)。
 */
export interface MethodRuntime {
  methodId: string;
  capabilities: MethodCapabilities;
  /** 创建 chart(确定性 Calculator)+ features(确定性) */
  createChart(input: Record<string, unknown>, observer: PlatformObserver): Promise<{
    chartId: string;
    chart: unknown;
    features: Record<string, unknown>;
    warnings: string[];
    verification: Record<string, unknown>;
    engineVersion: string;
    schemaVersion: string;
    /** 版本审计(§WP-E):skill/knowledge/prompt 版本 */
    skillVersion?: string;
    knowledgeVersion?: string;
    promptVersion?: string;
  }>;
  /** 解释(读 chart + features;不重排) */
  interpret(input: { reading: PlatformReadingRecord; question?: string; mode?: string; topic?: string }, observer: PlatformObserver): Promise<{ interpretation: unknown; evidenceRefs: string[]; featureIds: string[]; consistencyResult: boolean; model: string; provider?: string; skillVersion?: string; knowledgeVersion?: string; promptVersion?: string; usage?: ProviderUsage }>;
  /** 追问(同一 chart;query-aware evidence) */
  chat(input: { reading: PlatformReadingRecord; question: string; topic?: string }, observer: PlatformObserver): Promise<{ message: string; evidenceRefs: string[]; featureIds: string[]; usage?: ProviderUsage }>;
}

const registry = new Map<string, MethodRuntime>();

export function registerMethodRuntime(runtime: MethodRuntime): void {
  registry.set(runtime.methodId, runtime);
}

export function getMethodRuntime(methodId: string): MethodRuntime | undefined {
  return registry.get(methodId);
}

export function listMethodRuntimes(): MethodRuntime[] {
  return [...registry.values()];
}