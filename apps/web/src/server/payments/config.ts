/**
 * Stage 8-E 支付运营配置(§54/§9/§25/§27)—— 显式 env,带默认值;绝不按 key 猜测模式(§116)。
 * 业务值(如 stale 阈值)不做硬编码 —— 全部可配置。
 */
export interface PaymentOpsConfig {
  enabled: boolean;
  mode: 'sandbox' | 'live';
  provider: string;
  recoveryEnabled: boolean;
  pendingStaleMinutes: number;
  providerTimeoutMs: number;
  reconciliationEnabled: boolean;
  reconciliationIntervalMinutes: number;
  webhookMaxBytes: number;
  manualReviewStuckDays: number;
  testHarness: boolean;
}

export function paymentOpsConfig(): PaymentOpsConfig {
  const num = (raw: string | undefined, fallback: number, min: number, max: number): number => {
    const n = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const enabled = (process.env.PAYMENT_ENABLED ?? '') === 'true' || (process.env.PAYMENT_ENABLED ?? '') === '1';
  const mode: 'sandbox' | 'live' = process.env.PAYMENT_MODE === 'live' ? 'live' : 'sandbox';
  return {
    enabled,
    mode,
    provider: (process.env.PAYMENT_PROVIDER ?? 'alipay').toLowerCase(),
    recoveryEnabled: (process.env.PAYMENT_RECOVERY_ENABLED ?? 'true') !== 'false',
    pendingStaleMinutes: num(process.env.PAYMENT_PENDING_STALE_MINUTES, 60, 1, 60 * 24 * 30),
    providerTimeoutMs: num(process.env.PAYMENT_PROVIDER_TIMEOUT_MS, 5000, 100, 60000),
    reconciliationEnabled: (process.env.PAYMENT_RECONCILIATION_ENABLED ?? 'true') !== 'false',
    reconciliationIntervalMinutes: num(process.env.PAYMENT_RECONCILIATION_INTERVAL, 60, 1, 60 * 24),
    webhookMaxBytes: num(process.env.PAYMENT_WEBHOOK_MAX_BYTES, 65536, 1024, 1024 * 1024),
    manualReviewStuckDays: num(process.env.PAYMENT_MANUAL_REVIEW_THRESHOLD, 7, 1, 90),
    // 测试注入口(§7 注):仅 sandbox + PAYMENT_TEST_HARNESS=1 时,admin recovery 端点允许注入 provider 查询结果;
    // 生产路径绝不读取该值(见 recovery.ts / PROVIDER_SANDBOX_RUNBOOK.md)
    testHarness: mode === 'sandbox' && process.env.PAYMENT_TEST_HARNESS === '1',
  };
}
