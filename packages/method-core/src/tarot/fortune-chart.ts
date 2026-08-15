/**
 * FortuneChart<TarotDrawState> 组装(Stage 6-F Output Contract)
 */
import { randomUUID } from 'node:crypto';
import type { FortuneChart } from '@fate-platform/schemas';
import { drawTarot, type TarotDrawOptions } from './draw-engine.js';
import { TAROT_ENGINE_VERSION } from './deck.js';

/** 统一入口:输入 → FortuneChart<TarotDrawState>(抽牌由引擎决定,§31) */
export function calculateTarotFortuneChart(input: unknown): FortuneChart<import('@fate-platform/schemas').TarotDrawState> {
  const record = (input ?? {}) as Record<string, unknown>;
  const spreadId = typeof record.spreadId === 'string' ? record.spreadId : 'three-card-past-present-future';
  const orientationMode = record.orientationMode === 'upright-only' ? 'upright-only' as const : 'upright-and-reversed' as const;
  const seed = typeof record.seed === 'string' ? record.seed : undefined;
  const question = typeof record.question === 'string' ? record.question : undefined;
  const draw = seed ? drawTarot({ spreadId, orientationMode, randomness: { source: 'seeded-test', seed } }) : drawTarot({ spreadId, orientationMode });
  return {
    id: 'tarot-' + randomUUID(),
    method: 'tarot',
    createdAt: new Date().toISOString(),
    input: { question, extra: { spreadId, orientationMode, seed } },
    calendar: { engineVersion: TAROT_ENGINE_VERSION, randomnessSource: draw.randomnessSource, drawTimestamp: draw.drawTimestamp },
    chart: draw,
    summary: { title: 'Tarot Reading', keywords: ['tarot', 'draw', draw.spreadId] },
    evidence: [
      { rule: '抽牌由受控 Draw Engine 决定(immutable;LLM 不参与抽牌;tarot@0.1.0)' },
      { rule: '牌组:78 张 Rider–Waite–Smith style canonical deck' },
    ],
    warnings: [],
  };
}