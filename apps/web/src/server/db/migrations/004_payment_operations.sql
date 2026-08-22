-- Stage 8-E 支付运营 schema v1(§6/§33/§34)
-- 原则:003 历史 migration 不可变 —— 本迁移只做增量扩展 + 新表;
-- 核心不变量进数据库(UNIQUE/CHECK);经济真相仍只在 credit_ledger(8-C)。
-- 幂等:全部语句可重复执行(pg-schema-bootstrap 跑两遍)。

-- ===== 1. payment_orders 扩展:correlation_id + MANUAL_REVIEW 状态(§23/§6) =====
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS correlation_id TEXT;
ALTER TABLE payment_orders DROP CONSTRAINT IF EXISTS payment_orders_status_check;
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_status_check
  CHECK (status IN ('CREATED','PENDING_PAYMENT','PAID','FULFILLING','FULFILLED','CANCELLED','EXPIRED','FAILED','REFUND_PENDING','REFUNDED','MANUAL_REVIEW'));
CREATE INDEX IF NOT EXISTS idx_orders_correlation ON payment_orders(correlation_id);
-- 历史行回填:correlation 链锚点 = 订单 id(§23:orderId 贯穿 checkout→webhook→fulfillment→refund→audit)
UPDATE payment_orders SET correlation_id = id WHERE correlation_id IS NULL;

-- ===== 2. payment_events 扩展:correlation_id + 归一化事件(§14/§23) =====
ALTER TABLE payment_events ADD COLUMN IF NOT EXISTS correlation_id TEXT;
ALTER TABLE payment_events ADD COLUMN IF NOT EXISTS normalized_event TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_events_correlation ON payment_events(correlation_id);

-- ===== 3. refunds 扩展(§12/§13:幂等键 + 部分退款多行 + provider 退款号唯一映射) =====
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS correlation_id TEXT;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
-- v1 UNIQUE(order_id) 升级为 v2:允许部分退款多行;总额 <= 实收金额由服务事务 + 订单行锁强制(§13/§34/§35)
ALTER TABLE refunds DROP CONSTRAINT IF EXISTS refunds_order_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_idem_key ON refunds(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_provider_refund ON refunds(provider_refund_id) WHERE provider_refund_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_refunds_correlation ON refunds(correlation_id);

-- ===== 4. 恢复尝试(§7/§8:每次 recovery 均落库,可审计;并发安全由订单行锁保证) =====
CREATE TABLE IF NOT EXISTS payment_recovery_attempts (
  id              TEXT PRIMARY KEY,
  order_id        TEXT NOT NULL,
  trigger         TEXT NOT NULL CHECK (trigger IN ('WEBHOOK_RETRY','STALE_JOB','RECONCILE','MANUAL','ADMIN')),
  provider_result TEXT NOT NULL DEFAULT '',
  outcome         TEXT NOT NULL CHECK (outcome IN ('NOOP_ALREADY_FULFILLED','NOOP_TERMINAL','FULFILLED','MANUAL_REVIEW','PROVIDER_UNAVAILABLE','PROVIDER_PENDING','PAYMENT_FAILED','ERROR')),
  detail          TEXT NOT NULL DEFAULT '',
  correlation_id  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_recovery_attempts_order ON payment_recovery_attempts(order_id, created_at DESC);

-- ===== 5. 支付操作审计(§22:actor/action/target/before/after/reason/correlation;写入前脱敏) =====
CREATE TABLE IF NOT EXISTS payment_operation_audit (
  id             TEXT PRIMARY KEY,
  actor_user_id  TEXT,
  actor_type     TEXT NOT NULL CHECK (actor_type IN ('admin','system','user')),
  action         TEXT NOT NULL,
  target_type    TEXT NOT NULL CHECK (target_type IN ('ORDER','REFUND','MEMBERSHIP','MANUAL_REVIEW','RECOVERY')),
  target_id      TEXT NOT NULL,
  before_state   TEXT NOT NULL DEFAULT '',
  after_state    TEXT NOT NULL DEFAULT '',
  reason         TEXT NOT NULL DEFAULT '',
  correlation_id TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pay_audit_target ON payment_operation_audit(target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pay_audit_correlation ON payment_operation_audit(correlation_id);

-- ===== 6. 人工审核队列(§19/§20:队列 + 详情 + 安全动作;禁止绕过 domain service) =====
CREATE TABLE IF NOT EXISTS manual_reviews (
  id             TEXT PRIMARY KEY,
  kind           TEXT NOT NULL CHECK (kind IN ('ORDER','REFUND')),
  order_id       TEXT,
  refund_id      TEXT,
  reason_code    TEXT NOT NULL CHECK (reason_code IN ('AMOUNT_MISMATCH','CURRENCY_MISMATCH','PAYMENT_ID_CONFLICT','CREDIT_INSUFFICIENT','MEMBERSHIP_REFUND_POLICY','PARTIAL_REFUND_POLICY','PROVIDER_CONFLICT','REFUND_PROVIDER_FAILED','ECONOMIC_CONFLICT','UNKNOWN_INCONSISTENCY')),
  severity       TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  status         TEXT NOT NULL CHECK (status IN ('OPEN','REVIEWING','RESOLVED','ESCALATED')),
  detail         TEXT NOT NULL DEFAULT '',
  correlation_id TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at    TIMESTAMPTZ,
  resolved_by    TEXT
);
CREATE INDEX IF NOT EXISTS idx_manual_reviews_status ON manual_reviews(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_manual_reviews_order ON manual_reviews(order_id);
-- 同一订单同一原因只保留一个未关闭审核(§19:队列去重)
CREATE UNIQUE INDEX IF NOT EXISTS idx_manual_reviews_open_uniq ON manual_reviews(order_id, reason_code) WHERE status IN ('OPEN','REVIEWING') AND order_id IS NOT NULL;

-- ===== 7. 支付指标(§29/§30:PG 持久计数/仪表;多进程安全,无虚假 Prometheus) =====
CREATE TABLE IF NOT EXISTS payment_metrics (
  name       TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('counter','gauge','ms_sum','ms_count')),
  value      BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== 8. 支付限流(§26:DB-backed 固定窗口;无 Redis 环境的生产可用替代,能力边界见 PAYMENT_OBSERVABILITY.md) =====
CREATE TABLE IF NOT EXISTS payment_rate_limits (
  bucket       TEXT NOT NULL,
  window_start BIGINT NOT NULL,
  count        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);
