/**
 * Meihua Hexagram Registry(Stage 6-G,§16)
 * 64 卦 King Wen 序列;每卦由 upper/lower trigram 唯一确定;
 * linePattern 自下而上 6 爻(1=阳,0=阴),由上下卦 linePattern 拼接计算(不手工拼接卦名)。
 */
import type { MeihuaHexagram } from '@fate-platform/schemas';
import { getTrigramById, getTrigramByNumber } from './trigrams.js';

/** [number, canonicalName, upperTrigramId, lowerTrigramId](King Wen 序列) */
const HEX_DATA: ReadonlyArray<readonly [number, string, string, string]> = [
  [1, '乾', 'qian', 'qian'],
  [2, '坤', 'kun', 'kun'],
  [3, '屯', 'kan', 'zhen'],
  [4, '蒙', 'gen', 'kan'],
  [5, '需', 'kan', 'qian'],
  [6, '讼', 'qian', 'kan'],
  [7, '师', 'kun', 'kan'],
  [8, '比', 'kan', 'kun'],
  [9, '小畜', 'xun', 'qian'],
  [10, '履', 'qian', 'dui'],
  [11, '泰', 'kun', 'qian'],
  [12, '否', 'qian', 'kun'],
  [13, '同人', 'qian', 'li'],
  [14, '大有', 'li', 'qian'],
  [15, '谦', 'kun', 'gen'],
  [16, '豫', 'zhen', 'kun'],
  [17, '随', 'dui', 'zhen'],
  [18, '蛊', 'gen', 'xun'],
  [19, '临', 'kun', 'dui'],
  [20, '观', 'xun', 'kun'],
  [21, '噬嗑', 'li', 'zhen'],
  [22, '贲', 'gen', 'li'],
  [23, '剥', 'gen', 'kun'],
  [24, '复', 'kun', 'zhen'],
  [25, '无妄', 'qian', 'zhen'],
  [26, '大畜', 'gen', 'qian'],
  [27, '颐', 'gen', 'zhen'],
  [28, '大过', 'dui', 'xun'],
  [29, '坎', 'kan', 'kan'],
  [30, '离', 'li', 'li'],
  [31, '咸', 'dui', 'gen'],
  [32, '恒', 'zhen', 'xun'],
  [33, '遁', 'qian', 'gen'],
  [34, '大壮', 'zhen', 'qian'],
  [35, '晋', 'li', 'kun'],
  [36, '明夷', 'kun', 'li'],
  [37, '家人', 'xun', 'li'],
  [38, '睽', 'li', 'dui'],
  [39, '蹇', 'kan', 'gen'],
  [40, '解', 'zhen', 'kan'],
  [41, '损', 'gen', 'dui'],
  [42, '益', 'xun', 'zhen'],
  [43, '夬', 'dui', 'qian'],
  [44, '姤', 'qian', 'xun'],
  [45, '萃', 'dui', 'kun'],
  [46, '升', 'kun', 'xun'],
  [47, '困', 'dui', 'kan'],
  [48, '井', 'kan', 'xun'],
  [49, '革', 'dui', 'li'],
  [50, '鼎', 'li', 'xun'],
  [51, '震', 'zhen', 'zhen'],
  [52, '艮', 'gen', 'gen'],
  [53, '渐', 'xun', 'gen'],
  [54, '归妹', 'zhen', 'dui'],
  [55, '丰', 'zhen', 'li'],
  [56, '旅', 'li', 'gen'],
  [57, '巽', 'xun', 'xun'],
  [58, '兑', 'dui', 'dui'],
  [59, '涣', 'xun', 'kan'],
  [60, '节', 'kan', 'dui'],
  [61, '中孚', 'xun', 'dui'],
  [62, '小过', 'zhen', 'gen'],
  [63, '既济', 'kan', 'li'],
  [64, '未济', 'li', 'kan'],
];

export const MEIHUA_HEXAGRAMS: readonly MeihuaHexagram[] = HEX_DATA.map(([n, name, up, lo]) => {
  const upper = getTrigramById(up)!;
  const lower = getTrigramById(lo)!;
  return {
    hexagramId: 'hex.' + n,
    number: n,
    canonicalName: name,
    upperTrigram: upper.trigramId,
    lowerTrigram: lower.trigramId,
    linePattern: [...lower.linePattern, ...upper.linePattern],
  };
});

export function getHexagramById(hexagramId: string): MeihuaHexagram | undefined {
  return MEIHUA_HEXAGRAMS.find((h) => h.hexagramId === hexagramId);
}

export function getHexagramByTrigrams(upperTrigramId: string, lowerTrigramId: string): MeihuaHexagram | undefined {
  return MEIHUA_HEXAGRAMS.find((h) => h.upperTrigram === upperTrigramId && h.lowerTrigram === lowerTrigramId);
}