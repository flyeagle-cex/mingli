/**
 * GET /api/health(Stage 8-A.11 → Stage 8-B.11)—— liveness + readiness(真实服务探测)。
 * - liveness:进程存活(恒 true);
 * - readiness:postgres 模式 → 真实 SELECT 1;filesystem 模式 → 文件后端可用;
 * - services:{ database, cache }:真实探测(不泄露 URL/凭据/主机内部/堆栈,§8-B.11);
 * - 策略(ADR-023):DB 不可用 → 503 not-ready;Redis 不可用 → 200 + cache:"down" + degraded:true
 *   (cache ≠ truth,限流 fail-closed;持久化不受影响)。
 */
import { NextResponse } from 'next/server';
import { getStorageBackend } from '@/server/infra';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  let database = false;
  let cacheConfigured = false;
  let cache = false;
  try {
    const { infraReadiness } = await import('@/server/infra-bootstrap');
    const r = await infraReadiness();
    database = getStorageBackend() === 'postgres' ? r.database : true; // filesystem 模式:数据目录即后端
    cacheConfigured = r.cacheConfigured;
    cache = r.cache;
  } catch {
    database = false;
  }
  const ready = database;
  const body = {
    status: ready ? 'ready' : 'not_ready',
    liveness: true,
    readiness: ready,
    storage: getStorageBackend() === 'postgres' ? 'postgres' : 'filesystem',
    services: {
      database: database ? 'ok' : 'down',
      cache: cache ? 'ok' : cacheConfigured ? 'down' : 'process_local',
    },
    degraded: ready && cacheConfigured && !cache,
    time: new Date().toISOString(),
  };
  return NextResponse.json(body, {
    status: ready ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
