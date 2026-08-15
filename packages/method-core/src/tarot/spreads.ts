/**
 * Tarot Spread Registry(Stage 6-F,§9)
 * MVP:Single Card + Three Card(Past/Present/Future)。
 */
import type { TarotSpread } from '@fate-platform/schemas';

export const TAROT_SPREADS: readonly TarotSpread[] = [
  {
    spreadId: 'single-card',
    name: 'Single Card',
    cardCount: 1,
    positions: [{ positionId: 'present', label: 'Present' }],
    version: '1',
  },
  {
    spreadId: 'three-card-past-present-future',
    name: 'Three Card',
    cardCount: 3,
    positions: [
      { positionId: 'past', label: 'Past' },
      { positionId: 'present', label: 'Present' },
      { positionId: 'future', label: 'Future' },
    ],
    version: '1',
  },
];

export function getTarotSpread(spreadId: string): TarotSpread | undefined {
  return TAROT_SPREADS.find((s) => s.spreadId === spreadId);
}

export function listTarotSpreads(): TarotSpread[] {
  return [...TAROT_SPREADS];
}