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

/** 启动校验(非阻塞警告;生产缺失时 auth 功能拒绝启动注册/登录) */
export function validateServerEnv(): string[] {
  const e = getServerEnv();
  const warnings: string[] = [];
  if (!e.deepseekApiKey) warnings.push('DEEPSEEK_API_KEY 未设置(interpret/chat 不可用)');
  if (e.authSecret.length < 16) warnings.push('AUTH_SECRET 未设置或过短(<16 字符);会话签名将使用进程内随机(重启失效)');
  if (e.adminEmails.length === 0) warnings.push('ADMIN_EMAILS 未设置;无 Admin 账户');
  return warnings;
}
