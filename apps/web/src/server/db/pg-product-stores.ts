/**
 * PostgreSQL 产品存储(Stage 8-B.4)—— 与 Stage 7 JsonStore 同语义的 typed 实现。
 * - 使用 Stage 8-A schema(001_init.sql)的 typed 列(约束/FK 级联真实生效);
 * - create 语义 = JsonStore.save(覆盖式)→ ON CONFLICT (id) DO UPDATE(upsert);
 * - timestamptz 经 PostgresSqlDriver 归一化为 ISO 字符串;
 * - analytics/errors 保持 JSONL 文件(可观测事件,非产品真相;见 ADR-022)。
 */
import { getSqlDriver } from './sql-driver.js';

export interface ProductStore<T extends { id: string }> {
  create(item: T): Promise<T>;
  get(id: string): Promise<T | null>;
  update(item: T): Promise<T>;
  delete(id: string): Promise<boolean>;
  list(): Promise<T[]>;
  /** 事件型(仅 feedback):JSONL 等价语义 */
  appendLine?(item: T): Promise<void>;
  readLines?(limit?: number): Promise<T[]>;
}

export interface PgUser { id: string; email: string; passwordHash: string; salt: string; role: 'user' | 'admin'; createdAt: string }
export interface PgSession { id: string; tokenHash: string; userId: string; createdAt: string; expiresAt: string }
export interface PgReadingMeta { id: string; ownerUserId: string | null; ownerAnonId: string | null; method: string; summary: string; createdAt: string; status: 'created' | 'interpreted' | 'failed' }
export interface PgFavorite { id: string; userId: string; readingId: string; createdAt: string }
export interface PgShare { id: string; readingId: string; userId: string | null; createdAt: string; revokedAt: string | null }
export interface PgFeedback { id: string; readingId: string; method: string; userId: string | null; feedbackType: 'interpretation_issue' | 'calculation_issue' | 'ui_issue' | 'safety_issue' | 'other'; rating: 'helpful' | 'not_helpful' | 'report'; comment: string; createdAt: string }

export function createPgUserStore(): ProductStore<PgUser> {
  return {
    async create(u) { await getSqlDriver().query(`INSERT INTO users (id, email, password_hash, salt, role, created_at) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET email=$2, password_hash=$3, salt=$4, role=$5, created_at=$6`, [u.id, u.email, u.passwordHash, u.salt, u.role, u.createdAt]); return u; },
    async get(id) { const r = await getSqlDriver().query('SELECT * FROM users WHERE id = $1', [id]); return r.length ? rowToUser(r[0]) : null; },
    async update(u) { return (await this.create(u)); },
    async delete(id) { const r = await getSqlDriver().query('DELETE FROM users WHERE id = $1 RETURNING id', [id]); return r.length > 0; },
    async list() { const r = await getSqlDriver().query('SELECT * FROM users ORDER BY created_at'); return r.map(rowToUser); },
  };
}

export function createPgSessionStore(): ProductStore<PgSession> {
  return {
    async create(s) { await getSqlDriver().query('INSERT INTO sessions (id, token_hash, user_id, created_at, expires_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO UPDATE SET token_hash=$2, user_id=$3, created_at=$4, expires_at=$5', [s.id, s.tokenHash, s.userId, s.createdAt, s.expiresAt]); return s; },
    async get(id) { const r = await getSqlDriver().query('SELECT * FROM sessions WHERE id = $1', [id]); return r.length ? rowToSession(r[0]) : null; },
    async update(s) { return (await this.create(s)); },
    async delete(id) { const r = await getSqlDriver().query('DELETE FROM sessions WHERE id = $1 RETURNING id', [id]); return r.length > 0; },
    async list() { const r = await getSqlDriver().query('SELECT * FROM sessions ORDER BY created_at'); return r.map(rowToSession); },
  };
}

export function createPgReadingMetaStore(): ProductStore<PgReadingMeta> {
  return {
    async create(m) { await getSqlDriver().query('INSERT INTO reading_meta (reading_id, owner_user_id, owner_anon_id, method, summary, created_at, status) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (reading_id) DO UPDATE SET owner_user_id=$2, owner_anon_id=$3, method=$4, summary=$5, created_at=$6, status=$7', [m.id, m.ownerUserId, m.ownerAnonId, m.method, m.summary, m.createdAt, m.status]); return m; },
    async get(id) { const r = await getSqlDriver().query('SELECT * FROM reading_meta WHERE reading_id = $1', [id]); return r.length ? rowToMeta(r[0]) : null; },
    async update(m) { return (await this.create(m)); },
    async delete(id) { const r = await getSqlDriver().query('DELETE FROM reading_meta WHERE reading_id = $1 RETURNING reading_id', [id]); return r.length > 0; },
    async list() { const r = await getSqlDriver().query('SELECT * FROM reading_meta ORDER BY created_at DESC'); return r.map(rowToMeta); },
  };
}

export function createPgFavoriteStore(): ProductStore<PgFavorite> {
  return {
    async create(f) { await getSqlDriver().query('INSERT INTO favorites (id, user_id, reading_id, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET user_id=$2, reading_id=$3, created_at=$4', [f.id, f.userId, f.readingId, f.createdAt]); return f; },
    async get(id) { const r = await getSqlDriver().query('SELECT * FROM favorites WHERE id = $1', [id]); return r.length ? rowToFavorite(r[0]) : null; },
    async update(f) { return (await this.create(f)); },
    async delete(id) { const r = await getSqlDriver().query('DELETE FROM favorites WHERE id = $1 RETURNING id', [id]); return r.length > 0; },
    async list() { const r = await getSqlDriver().query('SELECT * FROM favorites ORDER BY created_at DESC'); return r.map(rowToFavorite); },
  };
}

export function createPgShareStore(): ProductStore<PgShare> {
  return {
    async create(s) { await getSqlDriver().query('INSERT INTO shares (id, reading_id, user_id, created_at, revoked_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO UPDATE SET reading_id=$2, user_id=$3, created_at=$4, revoked_at=$5', [s.id, s.readingId, s.userId, s.createdAt, s.revokedAt]); return s; },
    async get(id) { const r = await getSqlDriver().query('SELECT * FROM shares WHERE id = $1', [id]); return r.length ? rowToShare(r[0]) : null; },
    async update(s) { return (await this.create(s)); },
    async delete(id) { const r = await getSqlDriver().query('DELETE FROM shares WHERE id = $1 RETURNING id', [id]); return r.length > 0; },
    async list() { const r = await getSqlDriver().query('SELECT * FROM shares ORDER BY created_at DESC'); return r.map(rowToShare); },
  };
}

export function createPgFeedbackStore(): ProductStore<PgFeedback> {
  return {
    async create(f) { await getSqlDriver().query('INSERT INTO feedback (id, reading_id, method, user_id, feedback_type, rating, comment, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO UPDATE SET reading_id=$2, method=$3, user_id=$4, feedback_type=$5, rating=$6, comment=$7, created_at=$8', [f.id, f.readingId, f.method, f.userId, f.feedbackType, f.rating, f.comment, f.createdAt]); return f; },
    async get(id) { const r = await getSqlDriver().query('SELECT * FROM feedback WHERE id = $1', [id]); return r.length ? rowToFeedback(r[0]) : null; },
    async update(f) { return (await this.create(f)); },
    async delete(id) { const r = await getSqlDriver().query('DELETE FROM feedback WHERE id = $1 RETURNING id', [id]); return r.length > 0; },
    async list() { const r = await getSqlDriver().query('SELECT * FROM feedback ORDER BY created_at DESC'); return r.map(rowToFeedback); },
    /** JSONL 等价:append 即 INSERT(幂等 upsert) */
    async appendLine(f) { await this.create(f); },
    async readLines(limit = 500) { const r = await getSqlDriver().query('SELECT * FROM feedback ORDER BY created_at DESC LIMIT $1', [limit]); return r.map(rowToFeedback); },
  };
}

function rowToUser(r: Record<string, unknown>): PgUser { return { id: String(r.id), email: String(r.email), passwordHash: String(r.password_hash), salt: String(r.salt), role: r.role as PgUser['role'], createdAt: String(r.created_at) }; }
function rowToSession(r: Record<string, unknown>): PgSession { return { id: String(r.id), tokenHash: String(r.token_hash), userId: String(r.user_id), createdAt: String(r.created_at), expiresAt: String(r.expires_at) }; }
function rowToMeta(r: Record<string, unknown>): PgReadingMeta { return { id: String(r.reading_id), ownerUserId: r.owner_user_id === null ? null : String(r.owner_user_id), ownerAnonId: r.owner_anon_id === null ? null : String(r.owner_anon_id), method: String(r.method), summary: String(r.summary), createdAt: String(r.created_at), status: r.status as PgReadingMeta['status'] }; }
function rowToFavorite(r: Record<string, unknown>): PgFavorite { return { id: String(r.id), userId: String(r.user_id), readingId: String(r.reading_id), createdAt: String(r.created_at) }; }
function rowToShare(r: Record<string, unknown>): PgShare { return { id: String(r.id), readingId: String(r.reading_id), userId: r.user_id === null ? null : String(r.user_id), createdAt: String(r.created_at), revokedAt: r.revoked_at === null ? null : String(r.revoked_at) }; }
function rowToFeedback(r: Record<string, unknown>): PgFeedback { return { id: String(r.id), readingId: String(r.reading_id), method: String(r.method), userId: r.user_id === null ? null : String(r.user_id), feedbackType: r.feedback_type as PgFeedback['feedbackType'], rating: r.rating as PgFeedback['rating'], comment: String(r.comment), createdAt: String(r.created_at) }; }
