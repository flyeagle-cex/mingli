/**
 * Tarot Feature Extractor(Stage 6-F,§17)
 * 把 immutable Draw State → 确定性 Feature Layer(非 LLM)。
 * same draw → same features;只读;绝不修改 Draw Truth。
 * Feature 层禁止人生结论(未来一定会/他一定会回来/证明你们会结婚 禁止)。
 */
import type { TarotDrawState, TarotFeatureSet, TarotCard, TarotSuit } from '@fate-platform/schemas';
import { getTarotCard } from './deck.js';
import { getTarotSpread } from './spreads.js';

/** 确定性 Feature 白名单(§17) */
export function tarotFeatureIds(f: TarotFeatureSet): string[] {
  const out = [
    'tarot.spread',
    'tarot.draw_id',
    'tarot.card.major_count',
    'tarot.card.minor_count',
    'tarot.orientation.upright_count',
    'tarot.orientation.reversed_count',
  ];
  for (const pc of f.positionCards) {
    out.push('tarot.position.' + pc.positionId + '.card');
    out.push('tarot.position.' + pc.positionId + '.orientation');
  }
  for (const [suit, count] of Object.entries(f.suitDistribution)) {
    if (count && count > 0) out.push('tarot.suit.' + suit);
  }
  return out;
}

/** 提取 Feature(§17;确定性;不得修改 draw) */
export function extractTarotFeatures(draw: TarotDrawState): TarotFeatureSet {
  const positionCards = draw.cards.map((c) => ({ positionId: c.positionId, cardId: c.cardId, orientation: c.orientation }));
  const cards: TarotCard[] = draw.cards.map((c) => getTarotCard(c.cardId)!).filter(Boolean);
  const majorArcanaCount = cards.filter((c) => c.arcana === 'major').length;
  const minorArcanaCount = cards.filter((c) => c.arcana === 'minor').length;
  const suitDistribution: Partial<Record<TarotSuit, number>> = {};
  for (const c of cards) {
    if (c.suit) suitDistribution[c.suit] = (suitDistribution[c.suit] ?? 0) + 1;
  }
  const orientationCounts = {
    upright: draw.cards.filter((c) => c.orientation === 'upright').length,
    reversed: draw.cards.filter((c) => c.orientation === 'reversed').length,
  };
  const spread = getTarotSpread(draw.spreadId)!;
  const f: TarotFeatureSet = {
    spread: { spreadId: draw.spreadId, cardCount: spread.cardCount },
    positionCards,
    majorArcanaCount,
    minorArcanaCount,
    suitDistribution,
    orientationCounts,
    featureIds: [],
  };
  f.featureIds = tarotFeatureIds(f);
  return f;
}