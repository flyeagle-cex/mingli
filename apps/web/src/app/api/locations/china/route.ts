/**
 * GET /api/locations/china?q=南(Stage 6-J,WP-E,§45)
 * 全国行政区中文搜索(服务端;数据来自 method-core 受控生成的全国数据集)。
 * 返回 id/nameZh/provinceZh/displayName/level/timezone;不泄漏内部数据。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { searchChinaLocations } from '@fate-platform/method-core';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 30);
  const limitRaw = Number(req.nextUrl.searchParams.get('limit') ?? '8');
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 12) : 8;
  if (!q) {
    return NextResponse.json({ query: '', results: [] });
  }
  const results = searchChinaLocations(q, limit);
  return NextResponse.json({ query: q, results });
}
