/**
 * PaymentProvider 抽象(§27/§28)—— adapter 只与 Provider 对话/验签/归一化;
 * 绝不直接触碰 Ledger/余额(§28:Provider Adapter → Payment Service → Order → Fulfillment → Ledger)。
 * 真实调用凭证缺失 → PaymentProviderUnavailable(BLOCKED_BY_EXTERNAL_CREDENTIAL,§13)。
 */
export class PaymentProviderUnavailable extends Error {
  constructor(public readonly reason: 'BLOCKED_BY_EXTERNAL_CREDENTIAL' | 'PAYMENT_DISABLED', message: string) {
    super(message);
    this.name = 'PaymentProviderUnavailable';
  }
}

/** 归一化后的可信支付事件(验签通过后) */
export interface VerifiedPaymentEvent {
  provider: string;
  providerEventId: string;
  eventType: string;             // TRADE_SUCCESS / TRADE_FINISHED / TRADE_CLOSED ...
  outTradeNo: string;            // = 我们的订单 id
  providerPaymentId: string;     // 支付宝 trade_no
  amountMinor: number;
  currency: string;
  appId: string;                 // 商户身份
  sellerId: string;
  rawBodyHash: string;
}

export interface CheckoutResult {
  /** 收银台跳转/二维码 URL;真实创建需要商户凭证 */
  checkoutUrl: string;
  providerCheckoutId: string;
}

export interface PaymentProvider {
  readonly name: string;
  /** 验签:provider 异步通知为唯一支付证据(§34/§35) */
  verifyNotification(rawBody: string): boolean;
  /** 归一化(验签通过后调用) */
  parseNotification(rawBody: string): VerifiedPaymentEvent;
  /** 服务端创建支付订单(§29;真实调用) */
  createCheckout(order: { outTradeNo: string; subject: string; amountMinor: number; currency: string }): Promise<CheckoutResult>;
  /** 服务端查询交易状态(§66 对账用;真实调用) */
  queryPayment(outTradeNo: string): Promise<{ status: string; providerPaymentId: string | null; amountMinor: number }>;
  /** 退款(§61;真实调用) */
  createRefund(outTradeNo: string, amountMinor: number, reason: string): Promise<{ providerRefundId: string; status: string }>;
}
