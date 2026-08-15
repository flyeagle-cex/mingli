/**
 * Meihua(梅花易数)Trigram Registry(Stage 6-G,§15)
 * 八卦 canonical registry:先天卦数 1-8;line pattern 自下而上(1=阳爻,0=阴爻);
 * 五行:乾兑金/离火/震巽木/坎水/艮坤土。
 */
import type { MeihuaTrigram, MeihuaElement } from '@fate-platform/schemas';

export const MEIHUA_TRIGRAMS: readonly MeihuaTrigram[] = [
  { trigramId: 'qian', canonicalName: '乾', number: 1, linePattern: [1, 1, 1], element: 'metal', symbol: '☰' },
  { trigramId: 'dui', canonicalName: '兑', number: 2, linePattern: [1, 1, 0], element: 'metal', symbol: '☱' },
  { trigramId: 'li', canonicalName: '离', number: 3, linePattern: [1, 0, 1], element: 'fire', symbol: '☲' },
  { trigramId: 'zhen', canonicalName: '震', number: 4, linePattern: [1, 0, 0], element: 'wood', symbol: '☳' },
  { trigramId: 'xun', canonicalName: '巽', number: 5, linePattern: [0, 1, 1], element: 'wood', symbol: '☴' },
  { trigramId: 'kan', canonicalName: '坎', number: 6, linePattern: [0, 1, 0], element: 'water', symbol: '☵' },
  { trigramId: 'gen', canonicalName: '艮', number: 7, linePattern: [0, 0, 1], element: 'earth', symbol: '☶' },
  { trigramId: 'kun', canonicalName: '坤', number: 8, linePattern: [0, 0, 0], element: 'earth', symbol: '☷' },
];

export function getTrigramById(trigramId: string): MeihuaTrigram | undefined {
  return MEIHUA_TRIGRAMS.find((t) => t.trigramId === trigramId);
}

export function getTrigramByNumber(n: number): MeihuaTrigram | undefined {
  return MEIHUA_TRIGRAMS.find((t) => t.number === n);
}

export const MEIHUA_ENGINE_VERSION = 'meihua@0.1.0';