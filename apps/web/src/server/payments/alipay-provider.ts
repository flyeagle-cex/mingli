/**
 * AlipayAdapter(§8-D.7)—— 支付宝官方规范实现(见 STAGE8D_PROVIDER_DECISION.md)。
 * - 验签:RSA2(SHA256WithRSA);验签串 = 参数按 key 字典序 k=v 连接(排除 sign/sign_type;值为解码后原值);
 * - 支付成功判定:trade_status ∈ {TRADE_SUCCESS, TRADE_FINISHED} 且 app_id 匹配;
 * - 金额:total_amount(元,字符串)→ 整数分(minor units,避免浮点,§20);
 * - 出站调用(createCheckout/query/refund)需商户凭证 → 凭证缺失抛 PaymentProviderUnavailable(绝不伪造,§13/§14)。
 */
import { createVerify, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PaymentProviderUnavailable } from './provider.js';
import type { CheckoutResult, NormalizedPaymentEvent, PaymentProvider, RefundQueryResult, VerifiedPaymentEvent } from './provider.js';

export interface AlipayCredentials {
  appId: string;
  privateKey: string;
  alipayPublicKey: string;
}

export function alipayCredentialsFromEnv(): AlipayCredentials | null {
  const env = process.env;
  // PEM 多行值经 shell env 传递不可靠 → 支持 *_FILE 路径(生产常规做法,§36)
  const read = (p: string | undefined): string | null => {
    if (!p) return null;
    try { return readFileSync(p, 'utf8'); } catch { return null; }
  };
  const privateKey = env.ALIPAY_PRIVATE_KEY || read(env.ALIPAY_PRIVATE_KEY_FILE);
  const alipayPublicKey = env.ALIPAY_PUBLIC_KEY || read(env.ALIPAY_PUBLIC_KEY_FILE);
  if (!env.ALIPAY_APP_ID || !privateKey || !alipayPublicKey) return null;
  return { appId: env.ALIPAY_APP_ID, privateKey, alipayPublicKey };
}

/** 构建支付宝验签串(官方规范:key 升序,排除 sign/sign_type,值不 URL 编码) */
export function buildAlipaySignString(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k !== 'sign' && k !== 'sign_type' && params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => k + '=' + params[k])
    .join('&');
}

/** 解析 form-urlencoded body(支付宝 notify 为 application/x-www-form-urlencoded) */
export function parseFormBody(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of raw.split('&')) {
    if (!pair) continue;
    const idx = pair.indexOf('=');
    const k = idx >= 0 ? pair.slice(0, idx) : pair;
    const v = idx >= 0 ? pair.slice(idx + 1) : '';
    try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch { out[k] = v; }
  }
  return out;
}

/** RSA2(SHA256WithRSA)验签(真实验签逻辑;单测用本地密钥对) */
export function verifyRsa2Sha256(signString: string, signatureBase64: string, publicKeyPem: string): boolean {
  try {
    return createVerify('RSA-SHA256').update(signString, 'utf8').verify(publicKeyPem, Buffer.from(signatureBase64, 'base64'));
  } catch {
    return false;
  }
}

/** 金额字符串(元,两位小数)→ 整数分(不经过浮点,§20/§122) */
export function yuanStringToMinor(yuan: string): number {
  const neg = yuan.startsWith('-');
  const s = neg ? yuan.slice(1) : yuan;
  const [intPart = '0', decPart = ''] = s.split('.');
  const dec = (decPart + '00').slice(0, 2);
  const minor = Number.parseInt(intPart, 10) * 100 + Number.parseInt(dec, 10);
  return neg ? -minor : minor;
}

export class AlipayProvider implements PaymentProvider {
  readonly name = 'alipay';

  private creds(): AlipayCredentials {
    const c = alipayCredentialsFromEnv();
    if (!c) throw new PaymentProviderUnavailable('BLOCKED_BY_EXTERNAL_CREDENTIAL', '支付宝商户凭证未配置(ALIPAY_APP_ID/ALIPAY_PRIVATE_KEY/ALIPAY_PUBLIC_KEY)');
    return c;
  }

  verifyNotification(rawBody: string): boolean {
    // 验签只依赖公钥 + appId(不需要商户私钥)
    const env = process.env;
    const read = (p2: string | undefined): string | null => { if (!p2) return null; try { return readFileSync(p2, 'utf8'); } catch { return null; } };
    const alipayPublicKey = env.ALIPAY_PUBLIC_KEY || read(env.ALIPAY_PUBLIC_KEY_FILE);
    if (!alipayPublicKey) return false;
    const creds = { appId: env.ALIPAY_APP_ID ?? '', alipayPublicKey };
    const params = parseFormBody(rawBody);
    const sign = params.sign ?? '';
    const signType = (params.sign_type ?? 'RSA2').toUpperCase();
    if (!sign || signType !== 'RSA2') return false;
    return verifyRsa2Sha256(buildAlipaySignString(params), sign, creds.alipayPublicKey);
  }

  parseNotification(rawBody: string): VerifiedPaymentEvent {
    const appId = process.env.ALIPAY_APP_ID ?? '';
    const params = parseFormBody(rawBody);
    const tradeStatus = params.trade_status ?? '';
    if (appId && params.app_id !== appId) {
      throw new Error('app_id 与商户不匹配(§84)');
    }
    return {
      provider: this.name,
      providerEventId: params.notify_id ?? 'notify-' + createHash('sha256').update(rawBody).digest('hex').slice(0, 24),
      eventType: tradeStatus,
      outTradeNo: params.out_trade_no ?? '',
      providerPaymentId: params.trade_no ?? '',
      amountMinor: yuanStringToMinor(params.total_amount ?? '0'),
      currency: 'CNY',
      appId: params.app_id ?? '',
      sellerId: params.seller_id ?? '',
      rawBodyHash: createHash('sha256').update(rawBody).digest('hex'),
    };
  }

  async createCheckout(_order: { outTradeNo: string; subject: string; amountMinor: number; currency: string }): Promise<CheckoutResult> {
    void _order;
    this.creds(); // 凭证缺失 → BLOCKED_BY_EXTERNAL_CREDENTIAL(§13:绝不伪造收银台)
    // 真实网关调用需要商户私钥签名 + 开放平台网关;此处保持接口位(官方网关:openapi.alipay.com/gateway.do)
    throw new PaymentProviderUnavailable('BLOCKED_BY_EXTERNAL_CREDENTIAL', '真实网关调用未执行(需要商户凭证与网络);见 PROVIDER_INTEGRATION.md');
  }

  async queryPayment(_outTradeNo: string): Promise<{ status: string; providerPaymentId: string | null; amountMinor: number }> {
    void _outTradeNo;
    this.creds();
    throw new PaymentProviderUnavailable('BLOCKED_BY_EXTERNAL_CREDENTIAL', 'alipay.trade.query 未执行(需要商户凭证);见 PROVIDER_INTEGRATION.md');
  }

  async createRefund(_outTradeNo: string, _amountMinor: number, _reason: string): Promise<{ providerRefundId: string; status: string }> {
    void _outTradeNo; void _amountMinor; void _reason;
    this.creds();
    throw new PaymentProviderUnavailable('BLOCKED_BY_EXTERNAL_CREDENTIAL', 'alipay.trade.refund 未执行(需要商户凭证);见 PROVIDER_INTEGRATION.md');
  }

  async queryRefund(_outTradeNo: string): Promise<RefundQueryResult> {
    void _outTradeNo;
    this.creds();
    throw new PaymentProviderUnavailable('BLOCKED_BY_EXTERNAL_CREDENTIAL', 'alipay.trade.fastpay.refund.query 未执行(需要商户凭证);见 PROVIDER_INTEGRATION.md');
  }

  /** §14:支付宝 trade_status → 领域事件归一化(业务层不依赖原始状态串) */
  normalizeEvent(rawEventType: string): NormalizedPaymentEvent {
    switch (rawEventType) {
      case 'TRADE_SUCCESS':
      case 'TRADE_FINISHED':
        return 'PAYMENT_SUCCEEDED';
      case 'TRADE_CLOSED':
        return 'PAYMENT_CLOSED';
      case 'TRADE_PAY_FAILED':
        return 'PAYMENT_FAILED';
      case 'REFUND_SUCCESS':
        return 'REFUND_SUCCEEDED';
      case 'REFUND_FAIL':
        return 'REFUND_FAILED';
      case 'TRADE_REVERSED':
        return 'PAYMENT_REVERSED';
      default:
        return 'UNKNOWN';
    }
  }
}

export const alipayProvider: PaymentProvider = new AlipayProvider();

/** 环境配置的支付开关/模式(§115/§116:显式,不按 key 猜) */
export function paymentConfig(): { enabled: boolean; mode: 'sandbox' | 'live' } {
  const enabled = process.env.PAYMENT_ENABLED === 'true' || process.env.PAYMENT_ENABLED === '1';
  const mode = process.env.PAYMENT_MODE === 'live' ? 'live' : 'sandbox';
  return { enabled, mode };
}
