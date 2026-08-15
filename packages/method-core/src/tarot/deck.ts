/**
 * tarot(塔罗)确定性常量表(Stage 6-F)
 * canonical 78-card deck:22 Major Arcana + 56 Minor Arcana(Wands/Cups/Swords/Pentacles)。
 * cardId 为稳定主键;显示名仅为展示(§7)。
 * 来源:Rider–Waite–Smith style 结构(公共领域概念;项目自建结构化定义,§8)。
 */
import type { TarotArcana, TarotSuit, TarotRank, TarotCard } from '@fate-platform/schemas';

/** 22 Major Arcana(0-21) */
export const MAJOR_ARCANA: ReadonlyArray<{ cardId: string; name: string; number: number }> = [
  { cardId: 'major.the_fool', name: 'The Fool', number: 0 },
  { cardId: 'major.the_magician', name: 'The Magician', number: 1 },
  { cardId: 'major.the_high_priestess', name: 'The High Priestess', number: 2 },
  { cardId: 'major.the_empress', name: 'The Empress', number: 3 },
  { cardId: 'major.the_emperor', name: 'The Emperor', number: 4 },
  { cardId: 'major.the_hierophant', name: 'The Hierophant', number: 5 },
  { cardId: 'major.the_lovers', name: 'The Lovers', number: 6 },
  { cardId: 'major.the_chariot', name: 'The Chariot', number: 7 },
  { cardId: 'major.strength', name: 'Strength', number: 8 },
  { cardId: 'major.the_hermit', name: 'The Hermit', number: 9 },
  { cardId: 'major.wheel_of_fortune', name: 'Wheel of Fortune', number: 10 },
  { cardId: 'major.justice', name: 'Justice', number: 11 },
  { cardId: 'major.the_hanged_man', name: 'The Hanged Man', number: 12 },
  { cardId: 'major.death', name: 'Death', number: 13 },
  { cardId: 'major.temperance', name: 'Temperance', number: 14 },
  { cardId: 'major.the_devil', name: 'The Devil', number: 15 },
  { cardId: 'major.the_tower', name: 'The Tower', number: 16 },
  { cardId: 'major.the_star', name: 'The Star', number: 17 },
  { cardId: 'major.the_moon', name: 'The Moon', number: 18 },
  { cardId: 'major.the_sun', name: 'The Sun', number: 19 },
  { cardId: 'major.judgement', name: 'Judgement', number: 20 },
  { cardId: 'major.the_world', name: 'The World', number: 21 },
];

/** 4 suits */
export const SUITS: readonly TarotSuit[] = ['wands', 'cups', 'swords', 'pentacles'];

/** Minor ranks:ace + 2-10 + page/knight/queen/king */
export const MINOR_RANKS: ReadonlyArray<{ rank: TarotRank; name: string }> = [
  { rank: 'ace', name: 'Ace' },
  { rank: 'two', name: 'Two' },
  { rank: 'three', name: 'Three' },
  { rank: 'four', name: 'Four' },
  { rank: 'five', name: 'Five' },
  { rank: 'six', name: 'Six' },
  { rank: 'seven', name: 'Seven' },
  { rank: 'eight', name: 'Eight' },
  { rank: 'nine', name: 'Nine' },
  { rank: 'ten', name: 'Ten' },
  { rank: 'page', name: 'Page' },
  { rank: 'knight', name: 'Knight' },
  { rank: 'queen', name: 'Queen' },
  { rank: 'king', name: 'King' },
];

/** 全部 78 张(canonical) */
export const TAROT_DECK: readonly TarotCard[] = [
  ...MAJOR_ARCANA.map((m) => ({ cardId: m.cardId, canonicalName: m.name, arcana: 'major' as 'major', suit: null as null, rank: null as null, number: m.number })),
  ...SUITS.flatMap((suit) => MINOR_RANKS.map((r) => ({ cardId: 'minor.' + suit + '.' + r.rank, canonicalName: r.name + ' of ' + suitName(suit), arcana: 'minor' as 'minor', suit: suit as TarotSuit, rank: r.rank, number: null as null }))),
];

function suitName(suit: TarotSuit): string {
  const m: Record<TarotSuit, string> = { wands: 'Wands', cups: 'Cups', swords: 'Swords', pentacles: 'Pentacles' };
  return m[suit];
}

export const TAROT_ENGINE_VERSION = 'tarot@0.1.0';

export function getTarotCard(cardId: string): TarotCard | undefined {
  return TAROT_DECK.find((c) => c.cardId === cardId);
}