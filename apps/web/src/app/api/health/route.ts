/**
 * GET /api/health(Stage 8-A.11,§45-46)—— liveness + readiness(最小暴露,§46)
 */
import { NextResponse } from 'next/server';
import { hasSqlDriver } from '@/server/db/sql-driver';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  const db = hasSqlDriver();
  return NextResponse.json({
    status: 'ok',
    liveness: true,
    readiness: db, // PostgreSQL 集成 BLOCKED_BY_ENVIRONMENT 时为 false(见 docs/stage8a)
    storage: db ? 'postgres' : 'filesystem',
    time: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
