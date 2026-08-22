/**
 * Redis 运行时客户端(Stage 8-B.7/8-B.8,§35)—— 共享单例,禁止每请求新建连接。
 * - initRedisClient 由 infra-bootstrap 启动时调用(dev 无 REDIS_URL 时保持 null);
 * - 错误只落结构化脱敏日志(不打印 URL/凭据);重连策略:指数退避封顶 2s;
 * - 服务不可达 ≠ 配置缺失:启动不因此失败(降级策略见 ADR-023)。
 */
import { createClient } from 'redis';
import { getServerEnv } from '../env.js';

export type RedisClient = ReturnType<typeof createClient>;

let client: RedisClient | null = null;

export function initRedisClient(url?: string): RedisClient | null {
  const env = getServerEnv();
  const target = url ?? env.redisUrl;
  if (!target) return null;
  if (client) return client;
  client = createClient({
    url: target,
    socket: {
      connectTimeout: env.redisConnectTimeoutMs,
      reconnectStrategy: (retries) => Math.min(retries * 100, 2000),
    },
  });
  client.on('error', (err) => {
    console.error(JSON.stringify({ scope: 'redis', event: 'client_error', code: (err as { code?: string }).code ?? null }));
  });
  // 后台连接;不可达时命令层按 ADR-023 降级
  client.connect().catch(() => { /* ready 状态由 isReady 反映;不抛启动异常 */ });
  return client;
}

export function getRedisClient(): RedisClient | null {
  return client;
}

export function hasRedisClient(): boolean {
  return client !== null;
}

export async function redisPing(): Promise<boolean> {
  if (!client) return false;
  try {
    return (await client.ping()) === 'PONG';
  } catch {
    return false;
  }
}

export async function closeRedisClient(): Promise<void> {
  if (!client) return;
  const c = client;
  client = null;
  try { await c.quit(); } catch { c.disconnect(); }
}

/** 命令超时包装(§8-B.1 REDIS_COMMAND_TIMEOUT_MS) */
export async function withCommandTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(label + ' timeout')), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
