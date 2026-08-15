/**
 * Platform Error Model(Stage 6-C,WP-D,§4)
 * 公共结构化错误;高纬拒绝等 deterministic rejection 不是普通 500。
 */

export const PLATFORM_ERROR_CODES = [
  'VALIDATION_ERROR',
  'READING_NOT_FOUND',
  'METHOD_NOT_FOUND',
  'CALCULATION_REJECTED',
  'EVIDENCE_INCOMPLETE',
  'INTERPRETATION_FAILED',
  'MODEL_TIMEOUT',
  'MODEL_PROVIDER_ERROR',
  'CONSISTENCY_FAILED',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;

export type PlatformErrorCode = (typeof PLATFORM_ERROR_CODES)[number];

export interface PlatformError {
  code: PlatformErrorCode;
  message: string;
  status: number;
  details?: Record<string, unknown>;
  retryable?: boolean;
}

export class PlatformErrorImpl extends Error implements PlatformError {
  readonly code: PlatformErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;
  readonly retryable: boolean;
  constructor(input: { code: PlatformErrorCode; message: string; status?: number; details?: Record<string, unknown>; retryable?: boolean }) {
    super(input.message);
    this.code = input.code;
    this.status = input.status ?? 500;
    this.details = input.details;
    this.retryable = input.retryable ?? false;
  }
  toJSON(): PlatformError {
    return { code: this.code, message: this.message, status: this.status, details: this.details, retryable: this.retryable };
  }
}

/** 错误码 → HTTP 状态(§4/§55) */
export function statusOf(code: PlatformErrorCode): number {
  switch (code) {
    case 'VALIDATION_ERROR': return 400;
    case 'READING_NOT_FOUND': return 404;
    case 'METHOD_NOT_FOUND': return 404;
    case 'CALCULATION_REJECTED': return 422;
    case 'EVIDENCE_INCOMPLETE': return 422;
    case 'CONSISTENCY_FAILED': return 422;
    case 'MODEL_TIMEOUT': return 504;
    case 'MODEL_PROVIDER_ERROR': return 502;
    case 'RATE_LIMITED': return 429;
    case 'INTERPRETATION_FAILED': return 500;
    default: return 500;
  }
}

/** 是否可安全重试(§WP-D:只重试瞬时错误) */
export function isRetryable(code: PlatformErrorCode): boolean {
  return code === 'MODEL_TIMEOUT' || code === 'MODEL_PROVIDER_ERROR' || code === 'RATE_LIMITED';
}

/** 确定性的 Calculator 拒绝(高纬等)绝不可重试 */
export function isDeterministicRejection(code: PlatformErrorCode): boolean {
  return code === 'CALCULATION_REJECTED' || code === 'VALIDATION_ERROR' || code === 'CONSISTENCY_FAILED';
}
