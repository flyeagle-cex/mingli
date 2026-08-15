/**
 * DELETE /api/readings/astrology/[id](Stage 6-C,WP-F)— 删除 reading + interpretations + messages。
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { deleteReading, PlatformErrorImpl } from '@fate-platform/interpretation-core';
import { astrologyRepo } from '../../_repo';

export const runtime = 'nodejs';

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const ok = await deleteReading(astrologyRepo, id);
  if (!ok) {
    const err = new PlatformErrorImpl({ code: 'READING_NOT_FOUND', message: 'Reading 不存在。', status: 404 });
    return NextResponse.json({ error: err.toJSON() }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, readingId: id });
}