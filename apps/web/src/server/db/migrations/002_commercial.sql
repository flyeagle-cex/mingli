-- Stage 8-C 商业化 schema v1(§68-§70)
-- 原则:ledger = 经济真相(不可变);余额 = 投影(可 reconcile);usage = 使用状态机(幂等)。
-- 经济审计 vs 隐私删除:credit_ledger/usage_records 不建 FK ON DELETE CASCADE(§70,ADR-025)。

-- ===== 计划定义(§9-§13) =====
CREATE TABLE IF NOT EXISTS plans (
  id                   TEXT PRIMARY KEY,                -- 'FREE' | 'MEMBER'
  name                 TEXT NOT NULL,
  version              INT  NOT NULL DEFAULT 1,
  reading_daily_quota  INT  NOT NULL CHECK (reading_daily_quota >= 0),
  chat_daily_quota     INT  NOT NULL CHECK (chat_daily_quota >= 0),
  reading_price_credits INT NOT NULL CHECK (reading_price_credits >= 0),
  chat_price_credits    INT NOT NULL CHECK (chat_price_credits >= 0),
  allow_credit_usage    BOOLEAN NOT NULL DEFAULT false,
  active                BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== 用户当前计划(role ≠ plan;ADMIN 不自动无限,§9/§91) =====
CREATE TABLE IF NOT EXISTS user_plans (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan_id    TEXT NOT NULL REFERENCES plans(id),
  granted_by TEXT NOT NULL DEFAULT 'system',            -- adminUserId | 'system' | 'migration'
  reason     TEXT NOT NULL DEFAULT '',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_plans_plan ON user_plans(plan_id);

-- ===== 积分账户(投影;余额变化必须与 ledger 同事务,§21/§22) =====
CREATE TABLE IF NOT EXISTS credit_accounts (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance    INT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  reserved   INT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== 积分账本(不可变经济真相,§18-§20;无 UPDATE/DELETE 路径) =====
CREATE TABLE IF NOT EXISTS credit_ledger (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,                        -- 无 FK:用户删除后审计仍保留(§70;删除流程改为 anonymize)
  entry_type      TEXT NOT NULL CHECK (entry_type IN ('GRANT','USAGE','REFUND','ADJUSTMENT','EXPIRATION','SEED')),
  amount          INT  NOT NULL CHECK (amount <> 0),    -- 有符号:GRANT/REFUND 为正,USAGE 为负
  balance_after   INT  NOT NULL CHECK (balance_after >= 0),
  reason          TEXT NOT NULL DEFAULT '',
  reference_type  TEXT NOT NULL DEFAULT '',
  reference_id    TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL,
  actor_user_id   TEXT,                                  -- 谁执行(admin grant / system / null=系统)
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_ledger_user_created ON credit_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_type ON credit_ledger(entry_type);

-- ===== 使用记录(状态机 RESERVED→CONFIRMED/RELEASED/FAILED;§24-§25) =====
CREATE TABLE IF NOT EXISTS usage_records (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL,                        -- 登录用户 user-*;匿名 'anon:'+anonId(§54,无钱包)
  product          TEXT NOT NULL CHECK (product IN ('READING_STANDARD','CHAT_FOLLOWUP')),
  method           TEXT NOT NULL,
  reading_id       TEXT,
  request_id       TEXT NOT NULL,
  idempotency_key  TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('RESERVED','CONFIRMED','RELEASED','FAILED')),
  quota_used       INT  NOT NULL DEFAULT 0 CHECK (quota_used IN (0,1)),
  credits_reserved INT  NOT NULL DEFAULT 0 CHECK (credits_reserved >= 0),
  credits_charged  INT  NOT NULL DEFAULT 0 CHECK (credits_charged >= 0),
  pricing_version  INT  NOT NULL,
  plan_id          TEXT NOT NULL,
  model            TEXT NOT NULL DEFAULT '',
  input_tokens     INT  NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens    INT  NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cost_status      TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (cost_status IN ('ACTUAL','ESTIMATED','UNKNOWN','USAGE_METADATA_UNAVAILABLE')),
  cost_microunits  BIGINT NOT NULL DEFAULT 0 CHECK (cost_microunits >= 0),
  reserved_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at     TIMESTAMPTZ,
  released_at      TIMESTAMPTZ,
  failed_at        TIMESTAMPTZ,
  failure_code     TEXT NOT NULL DEFAULT '',
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_usage_user_created ON usage_records(user_id, reserved_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_status ON usage_records(status, reserved_at);

-- ===== 定价版本(用户价 = 产品定价,版本化,§28/§29) =====
CREATE TABLE IF NOT EXISTS pricing_versions (
  version        INT  NOT NULL,
  product        TEXT NOT NULL CHECK (product IN ('READING_STANDARD','CHAT_FOLLOWUP')),
  credits        INT  NOT NULL CHECK (credits >= 0),
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  note           TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (version, product)
);

-- ===== 模型成本表(内部成本核算,§30-§34;价格缺失=CONFIG_REQUIRED,不猜,§31) =====
CREATE TABLE IF NOT EXISTS model_cost_versions (
  version                      INT  NOT NULL,
  provider                     TEXT NOT NULL,
  model                        TEXT NOT NULL,
  input_microunits_per_token   BIGINT,
  output_microunits_per_token  BIGINT,
  currency                     TEXT NOT NULL DEFAULT 'USD',
  cost_source                  TEXT NOT NULL DEFAULT 'CONFIG_REQUIRED' CHECK (cost_source IN ('CONFIG_REQUIRED','OFFICIAL_CONFIG')),
  effective_from               TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (version, provider, model)
);

-- ===== 账本不可变(§20):DB 层禁止 UPDATE/DELETE(错误只能补偿条目) =====
CREATE OR REPLACE FUNCTION forbid_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'credit_ledger 不可变(§20):禁止 UPDATE/DELETE,请追加补偿条目';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ledger_immutable ON credit_ledger;
CREATE TRIGGER trg_ledger_immutable
BEFORE UPDATE OR DELETE ON credit_ledger
FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();
