/**
 * Tarot Controlled Draw Engine(Stage 6-F,§3/§10/§12-14)
 * - 从固定 78 张牌组中,按牌阵位置抽取(without replacement,§13);
 * - orientation 由引擎决定(§11);upright-only 尊重用户选择;
 * - 随机源:crypto(生产)/ seeded-test(测试可复现,§12/§44);
 * - 输出 = immutable Draw State(§14)。
 */
import { randomUUID, createHash, randomInt } from 'node:crypto';
import type { TarotDrawState, TarotDrawnCard, TarotOrientation, TarotOrientationMode, TarotRandomnessSource } from '@fate-platform/schemas';
import { TAROT_DECK, TAROT_ENGINE_VERSION } from './deck.js';
import { getTarotSpread } from './spreads.js';

export interface TarotDrawOptions {
  spreadId: string;
  orientationMode?: TarotOrientationMode;
  randomness?: { source?: TarotRandomnessSource; seed?: string };
}

/** 确定性伪随机(seeded;仅测试用;不用于生产) */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedToNumber(seed: string): number {
  const h = createHash('sha256').update(seed).digest();
  return h.readUInt32BE(0);
}

/** Fisher-Yates shuffle(就地) */
function shuffle<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function drawTarot(opts: TarotDrawOptions): TarotDrawState {
  const spread = getTarotSpread(opts.spreadId);
  if (!spread) throw new Error('未知牌阵: ' + opts.spreadId);
  const orientationMode = opts.orientationMode ?? 'upright-and-reversed';
  const source: TarotRandomnessSource = opts.randomness?.source ?? 'crypto';
  const seed = opts.randomness?.seed;

  // 随机源:seeded(测试)或 crypto(生产)
  let rnd: () => number;
  if (source === 'seeded-test' && seed) {
    rnd = mulberry32(seedToNumber(seed));
  } else if (source === 'seeded-test') {
    throw new Error('seeded-test 需要提供 seed');
  } else {
    rnd = () => randomInt(0, 1_000_000_000) / 1_000_000_000;
  }

  const shuffled = shuffle(TAROT_DECK, rnd);
  const cards: TarotDrawnCard[] = [];
  for (let i = 0; i < spread.cardCount; i++) {
    const card = shuffled[i];
    const position = spread.positions[i];
    let orientation: TarotOrientation;
    if (orientationMode === 'upright-only') {
      orientation = 'upright';
    } else {
      orientation = rnd() < 0.5 ? 'upright' : 'reversed';
    }
    cards.push({ positionId: position.positionId, cardId: card.cardId, orientation, drawOrder: i });
  }

  return {
    drawId: 'draw-' + randomUUID(),
    spreadId: spread.spreadId,
    spreadVersion: spread.version,
    cards,
    drawTimestamp: new Date().toISOString(),
    randomnessSource: source,
    engineVersion: TAROT_ENGINE_VERSION,
  };
}

/** 测试辅助:用 seed 产生可复现 draw(§44) */
export function drawTarotSeeded(spreadId: string, seed: string, orientationMode: TarotOrientationMode = 'upright-and-reversed'): TarotDrawState {
  return drawTarot({ spreadId, orientationMode, randomness: { source: 'seeded-test', seed } });
}

export { TAROT_DECK, getTarotCard } from './deck.js';
export { TAROT_SPREADS, getTarotSpread, listTarotSpreads } from './spreads.js';