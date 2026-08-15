/**
 * ReadingSession(Stage 5-B):一次解读会话的不可变上下文。
 * - chart = immutable truth(用户追问不得修改,§5);
 * - 内存存储:开发期临时、重启失效、单实例(§8-9);
 * - TTL 60 分钟;randomUUID(§10)。
 */
import { randomUUID } from 'node:crypto';
import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import type { BaziInterpretation } from './types.js';
import type { RelationshipFeatures } from './domain/features.js';
import type { RelationshipInterpretation } from './domain/relationship.js';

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

export interface ReadingSession {
  id: string;
  method: 'bazi';
  chart: FortuneChart<BaziChartData>;
  knowledgeContext: KnowledgeContext;
  initialInterpretation?: BaziInterpretation;
  /** Stage 5-C:关系专题解读会话(有值表示本会话以关系域为主) */
  relationship?: {
    features: RelationshipFeatures;
    interpretation: RelationshipInterpretation;
  };
  conversation: SessionMessage[];
  metadata: {
    createdAt: string;
    lastActiveAt: string;
    skillVersion: string;
    knowledgeVersion: string;
    interpretationVersion: string;
  };
}

export const SESSION_TTL_MS = 60 * 60 * 1000; // 60 分钟

/** 内存 Session 存储(开发期临时;重启失效;单实例;无索引列举) */
export class SessionStore {
  private sessions = new Map<string, { session: ReadingSession; expiresAt: number }>();

  create(input: {
    chart: FortuneChart<BaziChartData>;
    knowledgeContext: KnowledgeContext;
    initialInterpretation?: BaziInterpretation;
    relationship?: ReadingSession['relationship'];
  }): ReadingSession {
    const now = new Date().toISOString();
    const session: ReadingSession = {
      id: randomUUID(),
      method: 'bazi',
      chart: input.chart,
      knowledgeContext: input.knowledgeContext,
      initialInterpretation: input.initialInterpretation,
      relationship: input.relationship,
      conversation: [],
      metadata: {
        createdAt: now,
        lastActiveAt: now,
        skillVersion: input.initialInterpretation?.metadata.skillVersion ?? 'core-reading@0.1.0',
        knowledgeVersion: input.initialInterpretation?.metadata.knowledgeVersion ?? 'bazi-knowledge@0.1.0',
        interpretationVersion: input.initialInterpretation?.metadata.interpretationVersion ?? 'bazi-interpretation@0.1.0',
      },
    };
    this.sessions.set(session.id, { session, expiresAt: Date.now() + SESSION_TTL_MS });
    this.sweep();
    return session;
  }

  get(id: string): ReadingSession | null {
    const entry = this.sessions.get(id);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.sessions.delete(id);
      return null;
    }
    entry.expiresAt = Date.now() + SESSION_TTL_MS;
    entry.session.metadata.lastActiveAt = new Date().toISOString();
    return entry.session;
  }

  /** 删除(重新排盘时清理旧会话) */
  remove(id: string): void {
    this.sessions.delete(id);
  }

  private sweep(): void {
    const now = Date.now();
    for (const [id, entry] of this.sessions) {
      if (now > entry.expiresAt) this.sessions.delete(id);
    }
  }
}

export const globalSessionStore = new SessionStore();