/**
 * FortuneChart<MeihuaDivinationState> 组装(Stage 6-G Output Contract)
 */
import { randomUUID } from 'node:crypto';
import type { FortuneChart } from '@fate-platform/schemas';
import { ValidationError } from '../errors.js';
import { validateMeihuaInput, normalizeMeihuaInput } from './normalize-input.js';
import { divineMeihua } from './engine.js';
import { MEIHUA_ENGINE_VERSION } from './trigrams.js';

export function calculateMeihuaFortuneChart(input: unknown): FortuneChart<import('@fate-platform/schemas').MeihuaDivinationState> {
  const validation = validateMeihuaInput(input);
  if (!validation.ok) {
    throw new ValidationError(validation.errors, validation.warnings);
  }
  const normalized = normalizeMeihuaInput(input);
  return buildMeihuaFortuneChart(normalized);
}

export function buildMeihuaFortuneChart(normalized: ReturnType<typeof normalizeMeihuaInput>): FortuneChart<import('@fate-platform/schemas').MeihuaDivinationState> {
  const state = divineMeihua(normalized);
  return {
    id: 'meihua-' + randomUUID(),
    method: 'meihua',
    createdAt: new Date().toISOString(),
    input: {
      question: normalized.question,
      extra: {
        modeId: normalized.modeId,
        numberA: normalized.numberA,
        numberB: normalized.numberB,
        movingLine: normalized.movingLine,
        date: normalized.date,
        time: normalized.time,
      },
    },
    calendar: { engineVersion: MEIHUA_ENGINE_VERSION, modeId: normalized.modeId, timestamp: state.timestamp },
    chart: state,
    summary: { title: '梅花易数 · 起卦', keywords: ['meihua', '梅花易数', '本卦', '变卦'] },
    evidence: [
      { rule: '卦象由确定性 Divination Engine 计算(meihua@0.1.0;LLM 不参与起卦)' },
      { rule: 'mod 8 余 0 → 坤(8);mod 6 余 0 → 动爻 6' },
    ],
    warnings: [],
  };
}