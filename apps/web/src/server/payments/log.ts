/**
 * Stage 8-E 支付结构化日志(§24/§23)—— JSON 单行,含 correlationId/orderId;
 * 绝不打印私钥/凭证/Authorization/原始敏感数据(先 redactSecrets)。
 */
import { redactObject } from './log-redaction.js';

export interface PaymentLogFields {
  orderId?: string | null;
  refundId?: string | null;
  correlationId?: string | null;
  [k: string]: unknown;
}

export function paymentLog(event: string, fields: PaymentLogFields = {}): void {
  try {
    const safe = redactObject({ scope: 'payment', event, ...fields } as Record<string, unknown>);
    console.log(JSON.stringify(safe));
  } catch {
    /* 日志失败绝不阻断业务 */
  }
}
