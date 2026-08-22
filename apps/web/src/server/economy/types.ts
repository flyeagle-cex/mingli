/**
 * Stage 8-C 经济层类型(§8/§24/§25)—— 商业层绝不决定 Truth,只决定 ALLOW/DENY/RESERVE/CONFIRM/RELEASE。
 */
export type UsageProduct = 'READING_STANDARD' | 'CHAT_FOLLOWUP';
export type UsageStatus = 'RESERVED' | 'CONFIRMED' | 'RELEASED' | 'FAILED';
export type LedgerEntryType = 'GRANT' | 'USAGE' | 'REFUND' | 'ADJUSTMENT' | 'EXPIRATION' | 'SEED';

export interface Entitlement {
  planId: string;
  planName: string;
  readingDailyQuota: number;
  chatDailyQuota: number;
  readingPriceCredits: number;
  chatPriceCredits: number;
  allowCreditUsage: boolean;
}

export interface EconomyIdentity {
  /** 'user-<uuid>' 或 'anon:<anonId>';匿名无钱包(§54) */
  userId: string;
  anon: boolean;
}

export interface UsageCapture {
  model: string;
  inputTokens: number;
  outputTokens: number;
  costStatus: 'ACTUAL' | 'ESTIMATED' | 'UNKNOWN' | 'USAGE_METADATA_UNAVAILABLE';
  costMicrounits: number;
}

export interface ReserveResult {
  usageId: string;
  status: UsageStatus;
  quotaUsed: number;
  creditsReserved: number;
  planId: string;
  pricingVersion: number;
  /** 幂等重放:已存在记录 */
  replay: boolean;
}

export class EconomyError extends Error {
  constructor(public readonly code: 'INSUFFICIENT_QUOTA' | 'INSUFFICIENT_CREDITS' | 'USAGE_IN_PROGRESS' | 'USAGE_ALREADY_COMPLETED' | 'USAGE_NOT_FOUND' | 'LEDGER_CONFLICT', message: string) {
    super(message);
    this.name = 'EconomyError';
  }
}

/** UTC 自然日边界(§14:会计边界统一 UTC,不依赖服务器本地时区) */
export function utcDayStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
