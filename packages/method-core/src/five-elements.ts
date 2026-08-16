/**
 * Five-Element Relation Utility(Stage 6-J,WP-F,§26-28)
 * 唯一 deterministic 五行关系函数:relationOfFiveElements(a, b)。
 * - 相生表(§27 冻结):木→火 火→土 土→金 金→水 水→木
 * - 相克表(§28 冻结):木→土 土→水 水→火 火→金 金→木
 * LLM 不得自行判断五行生克;所有关系必须引用本模块输出或 Feature 层预计算结果。
 */

export type FiveElement = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

export type ElementRelation =
  | 'GENERATES'      // a 生 b
  | 'GENERATED_BY'   // b 生 a(a 被 b 生)
  | 'CONTROLS'       // a 克 b
  | 'CONTROLLED_BY'  // b 克 a(a 被 b 克)
  | 'SAME'           // 同五行
  | 'NONE';

/** §27 五行相生表(冻结):a 生 b */
export const FIVE_ELEMENT_GENERATES: ReadonlyArray<readonly [FiveElement, FiveElement]> = [
  ['wood', 'fire'],
  ['fire', 'earth'],
  ['earth', 'metal'],
  ['metal', 'water'],
  ['water', 'wood'],
];

/** §28 五行相克表(冻结):a 克 b */
export const FIVE_ELEMENT_CONTROLS: ReadonlyArray<readonly [FiveElement, FiveElement]> = [
  ['wood', 'earth'],
  ['earth', 'water'],
  ['water', 'fire'],
  ['fire', 'metal'],
  ['metal', 'wood'],
];

/**
 * a 与 b 的确定性五行关系(§26 唯一函数)。
 * 例:relationOfFiveElements('fire','earth') = GENERATES(午火生辰土);
 *     relationOfFiveElements('earth','wood') = CONTROLLED_BY(辰土被寅木克)。
 */
export function relationOfFiveElements(a: FiveElement, b: FiveElement): ElementRelation {
  if (a === b) return 'SAME';
  if (FIVE_ELEMENT_GENERATES.some(([x, y]) => x === a && y === b)) return 'GENERATES';
  if (FIVE_ELEMENT_GENERATES.some(([x, y]) => x === b && y === a)) return 'GENERATED_BY';
  if (FIVE_ELEMENT_CONTROLS.some(([x, y]) => x === a && y === b)) return 'CONTROLS';
  if (FIVE_ELEMENT_CONTROLS.some(([x, y]) => x === b && y === a)) return 'CONTROLLED_BY';
  return 'NONE';
}

/** 关系的中文人类可读描述(a 相对 b) */
export function elementRelationZh(relation: ElementRelation, a: FiveElement, b: FiveElement): string {
  const zh: Record<FiveElement, string> = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
  switch (relation) {
    case 'GENERATES': return zh[a] + '生' + zh[b];
    case 'GENERATED_BY': return zh[b] + '生' + zh[a] + '(' + zh[a] + '被' + zh[b] + '生)';
    case 'CONTROLS': return zh[a] + '克' + zh[b];
    case 'CONTROLLED_BY': return zh[b] + '克' + zh[a] + '(' + zh[a] + '被' + zh[b] + '克)';
    case 'SAME': return zh[a] + '与' + zh[b] + '比和';
    default: return zh[a] + '与' + zh[b] + '无直接生克';
  }
}
