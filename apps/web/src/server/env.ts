/**
 * Server Environment Validation(Stage 7-K,§29/§48)
 * 只允许 server 端 import(import 'server-only' 语义由约定 + Next 边界保证)。
 * 浏览器 bundle 中严禁出现 DEEPSEEK_API_KEY / AUTH_SECRET / ADMIN_*。
 */
export interface ServerEnv {
  deepseekApiKey: string | undefined;
  authSecret: string;
  adminEmails: string[];
  dataDir: string;
}

let cached: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const authSecret = process.env.AUTH_SECRET ?? '';
  const adminEmails = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  cached = {
    deepseekApiKey: process.env.DEEPSEEK_API_KEY,
    authSecret,
    adminEmails,
    dataDir: process.env.FATE_DATA_DIR ?? '.data/stage7',
  };
  return cached;
}

/** 启动校验(非阻塞警告) */
export function validateServerEnv(): string[] {
  const e = getServerEnv();
  const warnings: string[] = [];
  if (!e.deepseekApiKey) warnings.push('DEEPSEEK_API_KEY 未设置(interpret/chat 不可用)');
  if (e.authSecret.length < 16) warnings.push('AUTH_SECRET 未设置或过短(<16 字符);会话签名将使用进程内随机(重启失效)');
  if (e.adminEmails.length === 0) warnings.push('ADMIN_EMAILS 未设置;无 Admin 账户');
  return warnings;
}

/**
 * Stage 8-A.6,§27/§28:生产 fail-fast。
 * NODE_ENV=production 时关键变量缺失 → 抛错(不静默运行)。
 */
/** fail-fast 只校验 env 密钥(凭证文件 ~/.dsh/.credentials.yaml 由 DeepSeekProvider 自行解析;此处不做文件读取以保持 edge 兼容) */
function deepseekKeyAvailable(): boolean {
  return Boolean(process.env.DEEPSEEK_API_KEY);
}

export function assertProductionEnv(): string[] {
  const e = getServerEnv();
  const errors: string[] = [];
  if (process.env.NODE_ENV === 'production') {
    if (e.authSecret.length < 16) errors.push('生产环境必须设置 AUTH_SECRET(≥16 字符)');
    if (!deepseekKeyAvailable()) errors.push('生产环境必须设置 DEEPSEEK_API_KEY(或 ~/.dsh/.credentials.yaml)');
    if (!process.env.APP_URL) errors.push('生产环境必须设置 APP_URL');
  }
  return errors;
}
