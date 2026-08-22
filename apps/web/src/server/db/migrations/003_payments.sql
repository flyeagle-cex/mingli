-- Stage 8-D 支付 schema v1(§91-§96)
-- 原则:Payment 不创造经济真相;可信支付事件只触发 8-C Ledger/Entitlement 受控变化(§2/§3)。
-- 金额一律整数 minor units(§20);不保存卡数据/PAN/CVV(§40)。

-- ===== 可购买产品目录(SKU,服务端定价,§16-§19) =====
CREATE TABLE IF NOT EXISTS purchasable_products (
  id                TEXT PRIMARY KEY,                 -- SKU:CREDIT_SMALL / MEMBER_30D
  product_type      TEXT NOT NULL CHECK (product_type IN ('CREDIT_PACK','MEMBERSHIP_FIXED_TERM')),
  version           INT  NOT NULL DEFAULT 1,
  display_name      TEXT NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  amount_minor      INT  NOT NULL CHECK (amount_minor >= 0),
  currency          TEXT NOT NULL DEFAULT 'CNY',
  credits           INT  NOT NULL DEFAULT 0 CHECK (credits >= 0),
  membership_days   INT  NOT NULL DEFAULT 0 CHECK (membership_days >= 0),
  membership_plan_id TEXT,
  active            BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, version)
);

-- ===== 支付订单(状态机,§22-§25;无 paid 布尔) =====
CREATE TABLE IF NOT EXISTS payment_orders (
  id                   TEXT PRIMARY KEY,
  user_id              TEXT NOT NULL,                  -- 审计保留:无 FK 级联(§126;删除=anonymize)
  sku                  TEXT NOT NULL,
  product_version      INT  NOT NULL,
  display_name         TEXT NOT NULL,
  amount_minor         INT  NOT NULL CHECK (amount_minor >= 0),
  currency             TEXT NOT NULL,
  benefit_snapshot     JSONB NOT NULL,                 -- {credits, membershipDays, planId}
  provider             TEXT NOT NULL DEFAULT 'alipay',
  status               TEXT NOT NULL CHECK (status IN ('CREATED','PENDING_PAYMENT','PAID','FULFILLING','FULFILLED','CANCELLED','EXPIRED','FAILED','REFUND_PENDING','REFUNDED')),
  provider_checkout_id TEXT,
  provider_payment_id  TEXT,
  idempotency_key      TEXT NOT NULL,
  request_id           TEXT NOT NULL,
  paid_at              TIMESTAMPTZ,
  fulfilled_at         TIMESTAMPTZ,
  cancelled_at         TIMESTAMPTZ,
  refunded_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key),
  UNIQUE (provider, provider_payment_id)
);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON payment_orders(status);

-- ===== 支付事件(§39;签名状态+处理状态;UNIQUE(provider, provider_event_id) §42) =====
CREATE TABLE IF NOT EXISTS payment_events (
  id                 TEXT PRIMARY KEY,
  provider           TEXT NOT NULL,
  provider_event_id  TEXT NOT NULL,
  event_type         TEXT NOT NULL,
  body_hash          TEXT NOT NULL,
  signature_status   TEXT NOT NULL CHECK (signature_status IN ('VALID','INVALID','NOT_VERIFIED')),
  processing_status  TEXT NOT NULL CHECK (processing_status IN ('RECEIVED','VERIFIED','PROCESSING','PROCESSED','FAILED_RETRYABLE','FAILED_PERMANENT')),
  order_id           TEXT,
  provider_payment_id TEXT,
  amount_minor       INT,
  currency           TEXT,
  error_code         TEXT NOT NULL DEFAULT '',
  received_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at       TIMESTAMPTZ,
  UNIQUE (provider, provider_event_id)
);
CREATE INDEX IF NOT EXISTS idx_events_order ON payment_events(order_id);

-- ===== 会员(固定期,§26/§48;每笔订单一条,来源可追溯,§50) =====
CREATE TABLE IF NOT EXISTS memberships (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  plan_id         TEXT NOT NULL,
  source_order_id TEXT NOT NULL UNIQUE,                -- 一笔订单最多一条会员(§44)
  started_at      TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('ACTIVE','EXPIRED','REVOKED')),
  revoked_reason  TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at > started_at)
);
CREATE INDEX IF NOT EXISTS idx_memberships_user_ends ON memberships(user_id, ends_at DESC);

-- ===== 退款(admin-only,§54-§62;每订单一条 v1) =====
CREATE TABLE IF NOT EXISTS refunds (
  id                        TEXT PRIMARY KEY,
  order_id                  TEXT NOT NULL UNIQUE,
  user_id                   TEXT NOT NULL,
  admin_user_id             TEXT NOT NULL,
  reason                    TEXT NOT NULL,
  provider_refund_id        TEXT,
  amount_minor              INT  NOT NULL CHECK (amount_minor >= 0),
  status                    TEXT NOT NULL CHECK (status IN ('REFUND_REQUESTED','REFUND_PENDING','REFUNDED','REFUND_FAILED','MANUAL_REVIEW')),
  economic_reversal_status  TEXT NOT NULL DEFAULT 'NOT_STARTED' CHECK (economic_reversal_status IN ('NOT_STARTED','PROCESSING','SUCCEEDED','REVERSED','FAILED','NOT_APPLICABLE')),
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_refunds_order ON refunds(order_id);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON refunds(status);
