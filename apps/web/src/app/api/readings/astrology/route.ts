/**
 * POST /api/readings/astrology — 创建 Astrology Natal Reading(Stage 6-B,§22)
 * 输入:birthDate/birthTime/timezone/latitude/longitude/birthPlaceLabel?/question?
 * 流程:校验 → Calculator(VERIFIED)→ features → evidence;
 * 输出:readingId/chartId/chart/features/evidence/interpretation?(question 时)
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ValidationError } from '@fate-platform/method-core';
import { calculateAstrologyFortuneChart } from '@fate-platform/method-core';
import { extractAstrologyFeatures } from '@fate-platform/method-core';
import { globalAstrologyStore, runAstrologyInterpretation } from '@fate-platform/interpretation-core';
import { createAstrologyKnowledgeBase } from '@fate-platform/interpretation-core';
import { retrieveAstrologyEvidence } from '@fate-platform/interpretation-core';
import type { AstrologyChartData, FortuneChart } from '@fate-platform/schemas';

export const runtime = 'nodejs';

const kb = createAstrologyKnowledgeBase();

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: { code: 'invalid_json', message: '请求体不是合法 JSON。' } }, { status: 400 }); }
  const record = (body ?? {}) as Record<string, unknown>;
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim().slice(0, 200) : undefined;
  const input = { ...record } as Record<string, unknown>;
  delete input.question;
  try {
    const chart = calculateAstrologyFortuneChart(input);
    const features = extractAstrologyFeatures(chart.chart);
    const evidence = retrieveAstrologyEvidence(kb, chart.chart, features);
    const record2 = globalAstrologyStore.create({
      method: 'astrology',
      input,
      chart,
      features,
      evidence: evidence.items,
      warnings: [...(chart.warnings ?? []), ...evidence.warnings],
    });
    let interpretation;
    if (question) {
      const out = await runAstrologyInterpretation({ chartId: record2.chartId, chart: chart.chart, features, question }, { knowledgeBase: kb });
      record2.interpretation = out.interpretation;
      interpretation = out.interpretation;
    }
    return NextResponse.json({
      readingId: record2.readingId,
      chartId: record2.chartId,
      method: 'astrology',
      chart,
      features,
      evidence: evidence.items,
      interpretation,
      warnings: record2.warnings,
      versions: { engine: chart.chart.conventions.engineVersion, schema: chart.chart.conventions.schemaVersion },
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: { code: 'INPUT_INVALID', message: err.errors.map((e) => e.message).join('; ') } }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : '创建失败。';
    const map: Record<string, [string, number]> = {
      DST_BOUNDARY: ['TIME_NORMALIZATION_FAILED', 422],
      HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE: ['ASTROLOGY_LATITUDE_UNSUPPORTED', 422],
      UNSUPPORTED_DATE_RANGE: ['INPUT_INVALID', 422],
    };
    for (const [k, [code, status]] of Object.entries(map)) {
      if (msg.includes(k)) return NextResponse.json({ error: { code, message: msg.slice(0, 160) } }, { status });
    }
    return NextResponse.json({ error: { code: 'CALCULATOR_FAILED', message: '排盘失败。(' + msg.slice(0, 120) + ')' } }, { status: 500 });
  }
}