/**
 * 八字确定性常量表(Stage 3-A,本项目自持,不依赖库内部)
 * 与 lunar-javascript LunarUtil.WU_XING_GAN / WU_XING_ZHI / SHI_SHEN 交叉验证(见 tests)。
 */
import type {
  EarthlyBranch,
  HeavenlyStem,
  TenGod,
  WuxingElement,
} from '@fate-platform/schemas';

export const HEAVENLY_STEMS: readonly HeavenlyStem[] = [
  '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸',
];

export const EARTHLY_BRANCHES: readonly EarthlyBranch[] = [
  '子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥',
];

/** 天干五行 */
export const STEM_ELEMENT: Record<HeavenlyStem, WuxingElement> = {
  甲: 'wood', 乙: 'wood',
  丙: 'fire', 丁: 'fire',
  戊: 'earth', 己: 'earth',
  庚: 'metal', 辛: 'metal',
  壬: 'water', 癸: 'water',
};

/** 地支本气五行(Stage 3-A 五行统计口径) */
export const BRANCH_MAIN_QI: Record<EarthlyBranch, WuxingElement> = {
  子: 'water', 丑: 'earth', 寅: 'wood', 卯: 'wood',
  辰: 'earth', 巳: 'fire', 午: 'fire', 未: 'earth',
  申: 'metal', 酉: 'metal', 戌: 'earth', 亥: 'water',
};

/** 天干阴阳 */
export const STEM_YIN_YANG: Record<HeavenlyStem, 'yang' | 'yin'> = {
  甲: 'yang', 乙: 'yin', 丙: 'yang', 丁: 'yin', 戊: 'yang',
  己: 'yin', 庚: 'yang', 辛: 'yin', 壬: 'yang', 癸: 'yin',
};

/** 五行相生:a 生 b */
const GENERATES: ReadonlyArray<readonly [WuxingElement, WuxingElement]> = [
  ['wood', 'fire'],
  ['fire', 'earth'],
  ['earth', 'metal'],
  ['metal', 'water'],
  ['water', 'wood'],
];

/** 五行相克:a 克 b */
const CONTROLS: ReadonlyArray<readonly [WuxingElement, WuxingElement]> = [
  ['wood', 'earth'],
  ['earth', 'water'],
  ['water', 'fire'],
  ['fire', 'metal'],
  ['metal', 'wood'],
];

function generates(a: WuxingElement, b: WuxingElement): boolean {
  return GENERATES.some(([x, y]) => x === a && y === b);
}

function controls(a: WuxingElement, b: WuxingElement): boolean {
  return CONTROLS.some(([x, y]) => x === a && y === b);
}

/**
 * 十神:otherStem 对 dayStem 的十神(标准表,确定性)。
 * 生我者:偏印(同阴阳)/正印(异阴阳);我生者:食神(同)/伤官(异);
 * 我克者:偏财(同)/正财(异);克我者:七杀(同)/正官(异);
 * 同五行:比肩(同)/劫财(异)。
 */
export function tenGodOf(dayStem: HeavenlyStem, otherStem: HeavenlyStem): TenGod {
  const de = STEM_ELEMENT[dayStem];
  const oe = STEM_ELEMENT[otherStem];
  const sameYin = STEM_YIN_YANG[dayStem] === STEM_YIN_YANG[otherStem];
  if (de === oe) return sameYin ? '比肩' : '劫财';
  if (generates(oe, de)) return sameYin ? '偏印' : '正印'; // 生我
  if (generates(de, oe)) return sameYin ? '食神' : '伤官'; // 我生
  if (controls(de, oe)) return sameYin ? '偏财' : '正财'; // 我克
  if (controls(oe, de)) return sameYin ? '七杀' : '正官'; // 克我
  throw new Error('tenGodOf: unreachable');
}
