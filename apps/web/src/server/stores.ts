/**
 * Stage 7-B 数据概念(§8/§9):User / Session / ReadingMeta / Favorite / Share / Feedback / AnalyticsEvent / ErrorRecord
 * 全部经 JsonStore 持久化于 .data/stage7/;接口与 Stage 8 换 PostgreSQL 兼容(未来迁移只改实现)。
 */
import { createJsonStore } from './json-store.js';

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

export const userStore = createJsonStore<User>('users');
export const sessionStore = createJsonStore<Session>('sessions');
export const readingMetaStore = createJsonStore<ReadingMeta>('reading-meta');
export const favoriteStore = createJsonStore<Favorite>('favorites');
export const shareStore = createJsonStore<Share>('shares');
export const feedbackStore = createJsonStore<Feedback>('feedback');
export const analyticsStore = createJsonStore<AnalyticsEvent>('analytics');
export const errorStore = createJsonStore<ErrorRecord>('errors');
