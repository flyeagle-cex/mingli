-- Stage 8-A PostgreSQL schema v1(§11/§19/§20)
-- 约束:unique/not null/fk/index;Reading 快照 immutable(§12)

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);

CREATE TABLE IF NOT EXISTS readings (
  id               TEXT PRIMARY KEY,
  method_id        TEXT NOT NULL,
  chart_id         TEXT NOT NULL,
  engine_version   TEXT NOT NULL,
  schema_version   TEXT NOT NULL,
  skill_version    TEXT NOT NULL,
  knowledge_version TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL,
  updated_at       TIMESTAMPTZ NOT NULL,
  normalized_input JSONB NOT NULL,
  chart            JSONB NOT NULL,
  features         JSONB NOT NULL,
  warnings         JSONB NOT NULL,
  verification     JSONB NOT NULL,
  version_audit    JSONB,
  interpretation   JSONB,
  conversation     JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS reading_meta (
  reading_id     TEXT PRIMARY KEY REFERENCES readings(id) ON DELETE CASCADE,
  owner_user_id  TEXT REFERENCES users(id) ON DELETE CASCADE,
  owner_anon_id  TEXT,
  method         TEXT NOT NULL,
  summary        TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL,
  status         TEXT NOT NULL DEFAULT 'created'
);
CREATE INDEX IF NOT EXISTS idx_meta_owner_user ON reading_meta(owner_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS favorites (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_id TEXT NOT NULL REFERENCES readings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_favorite_user_reading UNIQUE (user_id, reading_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);

CREATE TABLE IF NOT EXISTS shares (
  id         TEXT PRIMARY KEY,
  reading_id TEXT NOT NULL REFERENCES readings(id) ON DELETE CASCADE,
  user_id    TEXT REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_shares_reading ON shares(reading_id);

CREATE TABLE IF NOT EXISTS feedback (
  id            TEXT PRIMARY KEY,
  reading_id    TEXT NOT NULL REFERENCES readings(id) ON DELETE CASCADE,
  method        TEXT NOT NULL,
  user_id       TEXT REFERENCES users(id) ON DELETE CASCADE,
  feedback_type TEXT NOT NULL CHECK (feedback_type IN ('interpretation_issue','calculation_issue','ui_issue','safety_issue','other')),
  rating        TEXT NOT NULL CHECK (rating IN ('helpful','not_helpful','report')),
  comment       TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_feedback_reading ON feedback(reading_id);
