/**
 * Server Environment Validation(Stage 7-K,§29/§48;Stage 8-B.1 扩展)
 * 只允许 server 端 import(import 'server-only' 语义由约定 + Next 边界保证)。
 * 浏览器 bundle 中严禁出现 DEEPSEEK_API_KEY / AUTH_SECRET / ADMIN_* / DATABASE_URL / REDIS_URL。
 */
export interface ServerEnv {
  deepseekApiKey: string | undefined;
  authSecret: string;
  adminEmails: string[];
  dataDir: string;
  /** Stage 8-B.1:基础设施契约 */
  databaseUrl: string | undefined;
  databaseSsl: boolean;
  databasePoolMax: number;
  databaseConnectTimeoutMs: number;
  redisUrl: string | undefined;
  redisConnectTimeoutMs: number;
  redisCommandTimeoutMs: number;
  infraMode: 'auto' | 'filesystem' | 'postgres';
}

let cached: ServerEnv | null = null;

/** 运行时 NODE_ENV(computed 访问避免 webpack DefinePlugin 构建期烘焙;next start 下仍为 production) */
export function runtimeNodeEnv(): string {
  return process.env['NODE_' + 'ENV'] ?? '';
}

function intFromEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  const n = raw ? Number.parseInt(raw, 10) : NaN;
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function boolFromEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return raw === '1' || raw.toLowerCase() === 'true';
}

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const authSecret = process.env.AUTH_SECRET ?? '';
  const adminEmails = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const modeRaw = (process.env.INFRA_MODE ?? 'auto').toLowerCase();
  cached = {
    deepseekApiKey: process.env.DEEPSEEK_API_KEY,
    authSecret,
    adminEmails,
    dataDir: process.env.FATE_DATA_DIR ?? '.data/stage7',
    databaseUrl: process.env.DATABASE_URL || undefined,
    databaseSsl: boolFromEnv('DATABASE_SSL', runtimeNodeEnv() === 'production'),
    databasePoolMax: intFromEnv('DATABASE_POOL_MAX', 10, 1, 50),
    databaseConnectTimeoutMs: intFromEnv('DATABASE_CONNECT_TIMEOUT_MS', 5000, 500, 60000),
    redisUrl: process.env.REDIS_URL || undefined,
    redisConnectTimeoutMs: intFromEnv('REDIS_CONNECT_TIMEOUT_MS', 5000, 500, 60000),
    redisCommandTimeoutMs: intFromEnv('REDIS_COMMAND_TIMEOUT_MS', 1000, 100, 60000),
    infraMode: modeRaw === 'filesystem' || modeRaw === 'postgres' ? modeRaw : 'auto',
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
 * Stage 8-A.6,§27/§28 + Stage 8-B.1:生产 fail-fast。
 * NODE_ENV=production 时关键变量缺失 → 抛错(不静默运行):
 * AUTH_SECRET / DEEPSEEK_API_KEY / APP_URL / DATABASE_URL / REDIS_URL。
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
    if (!e.databaseUrl) errors.push('生产环境必须设置 DATABASE_URL(§8-B.1:禁止生产静默回退文件存储)');
    if (!e.redisUrl) errors.push('生产环境必须设置 REDIS_URL(§8-B.1:分布式限流/缓存契约)');
  }
  return errors;
}

/**
 * Stage 8-B.1/8-B.10:存储模式解析。
 * - 'postgres':显式或 auto+DATABASE_URL → PostgreSQL 为 Source of Truth;
 * - 'filesystem':Stage 7 JsonStore(开发/迁移源;生产被 assertProductionEnv 阻止)。
 */
export function resolveInfraMode(): 'filesystem' | 'postgres' {
  const e = getServerEnv();
  if (e.infraMode === 'postgres') return 'postgres';
  if (e.infraMode === 'filesystem') return 'filesystem';
  return e.databaseUrl ? 'postgres' : 'filesystem';
}

/**
 * Stage 8-B.10:生产基础设施断言 —— 生产模式绝不使用不安全回退。
 * (服务本身不可达是运行时降级策略,见 ADR-023;这里只禁止配置级回退。)
 */
export function assertProductionInfrastructure(): string[] {
  const errors: string[] = [];
  if (process.env.NODE_ENV !== 'production') return errors;
  const e = getServerEnv();
  if (resolveInfraMode() !== 'postgres') errors.push('生产环境存储必须为 PostgreSQL(INFRA_MODE=postgres 或 DATABASE_URL)');
  if (!e.redisUrl) errors.push('生产环境必须配置 REDIS_URL(禁止回退进程内限流/缓存)');
  return errors;
}
