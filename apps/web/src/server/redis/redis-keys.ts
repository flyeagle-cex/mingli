/**
 * Redis key 纪律(§12/§8-B.7):namespaced + versioned + environment-aware + domain-aware。
 * 原始 key(可能含出生日期/输入)先 SHA-256 再落库 —— Redis 中绝不出现明文隐私数据。
 */
import { createHash } from 'node:crypto';

export const REDIS_KEY_VERSION = 'v1';

export function redisNamespace(): string {
  return 'fate:' + (process.env.NODE_ENV ?? 'dev') + ':' + REDIS_KEY_VERSION + ':';
}

/** 哈希化 key 片段(隐私纪律,§12) */
export function hashKeyPart(raw: string): string {
  return createHash('sha256').update(raw).digest('hex').slice(0, 40);
}
