/**
 * ReadingSession(Stage 5-B):一次解读会话的不可变上下文。
 * - chart = immutable truth(用户追问不得修改,§5);
 * - 内存存储:开发期临时、重启失效、单实例(§8-9);
 * - TTL 60 分钟;randomUUID(§10)。
 */
import { randomUUID } from 'node:crypto';
import type { FortuneChart } from '@fate-platform/schemas';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import type { BaziInterpretation } from './types.js';

export interface SessionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  sequence: number;
  /** assistant 消息的引用(grounding) */
  chartRefs?: string[];
  knowledgeRefs?: string[];
  warnings?: string[];
}

/**
 * ReadingSession — 一次解读的不可变上下文(Stage 6-0 V2 泛化)
 * - TChart:方法专属盘面(如 BaziChartData / 未来 AstrologyChartData),§43/§87;
 * - domains:已挂载的 Domain 状态(懒加载,§22/§23);key = 'methodId.domainId'(§15)。
 * - chart 不可变;TTL 60min;randomUUID;no listing(均保持)。
 */
export interface DomainState<TFeatures = unknown> {
  /** 域特征 = deterministic or explicitly validated feature layer(§24,LLM 不产生) */
  features: TFeatures;
  /** 可缺:features-only 升级(懒加载)时无既有 LLM 解读 */
  interpretation?: unknown;
  createdAt: string;
  version: string;
}

export interface ReadingSession<TChart = unknown> {
  id: string;
  method: string;
  chart: FortuneChart<TChart>;
  knowledgeContext: KnowledgeContext;
  initialInterpretation?: BaziInterpretation;
  /** Stage 6-0 V2:通用 Domain 状态存储('methodId.domainId' → state),§22 */
  domains: Record<string, DomainState>;
  conversation: SessionMessage[];
  metadata: {
    createdAt: string;
    lastActiveAt: string;
    skillVersion: string;
    knowledgeVersion: string;
    interpretationVersion: string;
  };
}

export const SESSION_TTL_MS = 60 * 60 * 1000; // 60 分钟(保持,§11)

/** lookup 结果:区分 未找到 / 已过期(§7:不再把所有失败伪装成 expired) */
export type SessionLookupResult<TChart = unknown> =
  | { status: 'ok'; session: ReadingSession<TChart> }
  | { status: 'not_found' }
  | { status: 'expired' };

/** 内存 Session 存储(开发期临时;重启失效;单实例;无索引列举) */
export class SessionStore<TChart = unknown> {
  private sessions = new Map<string, { session: ReadingSession<TChart>; expiresAt: number }>();
  private nowFn: () => number;

  /** now 可注入(测试用;生产用 Date.now()) */
  constructor(options: { now?: () => number } = {}) {
    this.nowFn = options.now ?? (() => Date.now());
  }

  create(input: {
    chart: FortuneChart<TChart>;
    knowledgeContext: KnowledgeContext;
    initialInterpretation?: BaziInterpretation;
    method?: string;
    domains?: Record<string, DomainState>;
  }): ReadingSession<TChart> {
    const now = new Date().toISOString();
    const session: ReadingSession<TChart> = {
      id: randomUUID(),
      method: input.method ?? 'bazi',
      chart: input.chart,
      knowledgeContext: input.knowledgeContext,
      initialInterpretation: input.initialInterpretation,
      domains: input.domains ?? {},
      conversation: [],
      metadata: {
        createdAt: now,
        lastActiveAt: now,
        skillVersion: input.initialInterpretation?.metadata.skillVersion ?? 'core-reading@0.1.0',
        knowledgeVersion: input.initialInterpretation?.metadata.knowledgeVersion ?? 'bazi-knowledge@0.1.0',
        interpretationVersion: input.initialInterpretation?.metadata.interpretationVersion ?? 'bazi-interpretation@0.1.0',
      },
    };
    this.sessions.set(session.id, { session, expiresAt: this.nowFn() + SESSION_TTL_MS });
    this.sweep();
    return session;
  }

  /** 结构化查询:ok / not_found / expired(§7 错误语义) */
  lookup(id: string): SessionLookupResult<TChart> {
    const entry = this.sessions.get(id);
    if (!entry) return { status: 'not_found' };
    if (this.nowFn() > entry.expiresAt) {
      this.sessions.delete(id);
      return { status: 'expired' };
    }
    entry.expiresAt = this.nowFn() + SESSION_TTL_MS;
    entry.session.metadata.lastActiveAt = new Date().toISOString();
    return { status: 'ok', session: entry.session };
  }

  /** 兼容接口:ok → session,否则 null */
  get(id: string): ReadingSession<TChart> | null {
    const r = this.lookup(id);
    return r.status === 'ok' ? r.session : null;
  }

  /** 删除(重新排盘时清理旧会话) */
  remove(id: string): void {
    this.sessions.delete(id);
  }

  private sweep(): void {
    const now = this.nowFn();
    for (const [id, entry] of this.sessions) {
      if (now > entry.expiresAt) this.sessions.delete(id);
    }
  }
}

/**
 * 唯一 server-side shared session store(§3/§4 Hotfix):
 * Next.js 对每个 API route 独立打包,若模块顶层 new SessionStore(),
 * interpret 与 chat 会各自持有一份 Map → session 永远找不到。
 * 通过 globalThis 持有唯一实例:无论模块被加载几份(dev/HMR/多 chunk),
 * 都共享同一个 store。server-only(仅被 server route 引用);不泄露到 client;
 * 不声称生产级持久化;TTL/UUID/no-listing 保持不变。
 */
const GLOBAL_SESSION_STORE_KEY = '__FATE_GLOBAL_SESSION_STORE__';

declare global {
  // eslint-disable-next-line no-var
  var __FATE_GLOBAL_SESSION_STORE__: SessionStore | undefined;
}

export function getGlobalSessionStore(): SessionStore {
  const existing = globalThis[GLOBAL_SESSION_STORE_KEY];
  if (existing) return existing;
  const store = new SessionStore();
  globalThis[GLOBAL_SESSION_STORE_KEY] = store;
  return store;
}

export const globalSessionStore: SessionStore = getGlobalSessionStore();