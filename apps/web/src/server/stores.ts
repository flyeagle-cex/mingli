/**
 * Stage 7-B 数据概念(§8/§9):User / Session / ReadingMeta / Favorite / Share / Feedback / AnalyticsEvent / ErrorRecord
 * 全部经 JsonStore 持久化于 .data/stage7/;接口与 Stage 8 换 PostgreSQL 兼容(未来迁移只改实现)。
 */

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface Session {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ReadingMeta {
  id: string; // = readingId
  ownerUserId: string | null;
  ownerAnonId: string | null;
  method: string;
  summary: string;
  createdAt: string;
  status: 'created' | 'interpreted' | 'failed';
}

export interface Favorite {
  id: string; // userId + ':' + readingId
  userId: string;
  readingId: string;
  createdAt: string;
}

export interface Share {
  id: string; // token
  readingId: string;
  userId: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface Feedback {
  id: string;
  readingId: string;
  method: string;
  userId: string | null;
  feedbackType: 'interpretation_issue' | 'calculation_issue' | 'ui_issue' | 'safety_issue' | 'other';
  rating: 'helpful' | 'not_helpful' | 'report';
  comment: string;
  createdAt: string;
}

export interface AnalyticsEvent {
  id: string;
  event: string;
  method?: string;
  userId: string | null;
  anonId: string | null;
  success?: boolean;
  latencyMs?: number;
  createdAt: string;
}

export interface ErrorRecord {
  id: string;
  requestId: string;
  route: string;
  method: string;
  stage: string;
  errorType: string;
  status?: number;
  message: string;
  createdAt: string;
}

/**
 * Store 接线(Stage 8-B.4):postgres 模式 → typed PostgreSQL 表;filesystem 模式 → Stage 7 JsonStore。
 * 接口统一为异步(Promise)(真实数据库 I/O);analytics/errors 事件流保持 JSONL(可观测事件,非产品真相,ADR-022)。
 */
import { createJsonStore } from './json-store.js';
import { getStorageBackend } from './infra.js';
import { initInfrastructure } from './infra-bootstrap.js';
initInfrastructure(); // 幂等;Node 运行时首次加载即接线(§8-B.10;edge 图永不触碰 pg/redis)
import {
  createPgUserStore, createPgSessionStore, createPgReadingMetaStore,
  createPgFavoriteStore, createPgShareStore, createPgFeedbackStore,
} from './db/pg-product-stores.js';

export interface Store<T extends { id: string }> {
  create(item: T): Promise<T>;
  get(id: string): Promise<T | null>;
  update(item: T): Promise<T>;
  delete(id: string): Promise<boolean>;
  list(): Promise<T[]>;
  appendLine?(item: T): Promise<void>;
  readLines?(limit?: number): Promise<T[]>;
}

function wrapJson<T extends { id: string }>(j: ReturnType<typeof createJsonStore<T>>): Store<T> {
  return {
    create: (i) => Promise.resolve(j.create(i)),
    get: (id) => Promise.resolve(j.get(id)),
    update: (i) => Promise.resolve(j.update(i)),
    delete: (id) => Promise.resolve(j.delete(id)),
    list: () => Promise.resolve(j.list()),
    appendLine: (i) => Promise.resolve(j.appendLine(i)),
    readLines: (n) => Promise.resolve(j.readLines(n)),
  };
}

function isPg(): boolean { return getStorageBackend() === 'postgres'; }

export const userStore: Store<User> = isPg() ? createPgUserStore() : wrapJson(createJsonStore<User>('users'));
export const sessionStore: Store<Session> = isPg() ? createPgSessionStore() : wrapJson(createJsonStore<Session>('sessions'));
export const readingMetaStore: Store<ReadingMeta> = isPg() ? createPgReadingMetaStore() : wrapJson(createJsonStore<ReadingMeta>('reading-meta'));
export const favoriteStore: Store<Favorite> = isPg() ? createPgFavoriteStore() : wrapJson(createJsonStore<Favorite>('favorites'));
export const shareStore: Store<Share> = isPg() ? createPgShareStore() : wrapJson(createJsonStore<Share>('shares'));
export const feedbackStore: Store<Feedback> = isPg() ? createPgFeedbackStore() : wrapJson(createJsonStore<Feedback>('feedback'));
// analytics/errors:事件流(JSONL),非产品真相 —— 两种模式下都保持文件追加(ADR-022)
export const analyticsStore = wrapJson(createJsonStore<AnalyticsEvent>('analytics'));
export const errorStore = wrapJson(createJsonStore<ErrorRecord>('errors'));
