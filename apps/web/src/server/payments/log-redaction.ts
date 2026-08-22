/**
 * Stage 8-E 日志/审计脱敏(§24)—— 支付链路任何写日志/审计的地方必须先过这里。
 * 覆盖:私钥块 / API secret / Authorization / 密码 / sk- 类令牌 / 卡号模式。
 * 审计日志只是审计 —— 经济真相仍是 credit_ledger(§22)。
 */

const PRIV_KEY_RE = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g;
const AUTH_RE = /(AUTHORIZATION|authorization)\s*[:=]\s*Bearer\s+[A-Za-z0-9._~+/=-]+/g;
const SECRET_RE = /(ALIPAY_PRIVATE_KEY|ALIPAY_PUBLIC_KEY|ALIPAY_APP_ID|DEEPSEEK_API_KEY|AUTH_SECRET|DATABASE_URL|REDIS_URL)\s*[:=]\s*[^\s,;\r\n"']+/g;
const TOKEN_RE = /\bsk-[A-Za-z0-9_-]{16,}\b/g;
const PASSWORD_RE = /\b(password|passwd|pwd)\s*[:=]\s*[^\s,;\r\n"']+/gi;
const CARD_RE = /\b\d{13,19}\b(?=[^\d]|$)/g;

/** 对任意进入日志/审计的文本脱敏 */
export function redactSecrets(text: string): string {
  let out = text;
  out = out.replace(PRIV_KEY_RE, '[REDACTED_PRIVATE_KEY]');
  out = out.replace(AUTH_RE, '$1: [REDACTED_AUTH]');
  out = out.replace(SECRET_RE, '$1=[REDACTED_SECRET]');
  out = out.replace(TOKEN_RE, '[REDACTED_TOKEN]');
  out = out.replace(PASSWORD_RE, '$1=[REDACTED_PASSWORD]');
  out = out.replace(CARD_RE, '[REDACTED_CARD_LIKE]');
  return out;
}

/** 对对象中的所有 string 字段递归脱敏(不改原对象) */
export function redactObject<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') out[k] = redactSecrets(v);
    else if (v !== null && typeof v === 'object' && !Array.isArray(v)) out[k] = redactObject(v as Record<string, unknown>);
    else out[k] = v;
  }
  return out as T;
}

/** 审计/错误 reason 长度限制(§22:敏感信息不落审计) */
export function sanitizeReason(reason: string, maxLen = 200): string {
  return redactSecrets(String(reason)).slice(0, maxLen);
}
