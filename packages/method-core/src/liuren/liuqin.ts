/**
 * Liuren Liuqin(六亲)Deterministic Convention(Stage 6-K,WP-D,§26-28;ADR-016)
 * 相对日干五行(元素层,不分阴阳 —— 课传六亲主流口径):
 *   同我 → 兄弟;我生 → 子孙;生我 → 父母;我克 → 妻财;克我 → 官鬼。
 * 注意(§27):大六壬六亲 ≠ 八字十神,不直接复用 Bazi 显示逻辑。
 * 状态:IMPLEMENTED(convention 冻结于 ADR-016;元素层主流口径)。
 */
import type { FiveElement } from '../five-elements.js';
import { relationOfFiveElements } from '../five-elements.js';

export type LiurenLiuqin = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';

/** 日干五行 vs 目标五行 → 六亲(唯一函数) */
export function liuqinOfElementPair(dayElement: FiveElement, targetElement: FiveElement): LiurenLiuqin {
  switch (relationOfFiveElements(dayElement, targetElement)) {
    case 'SAME': return '兄弟';
    case 'GENERATES': return '子孙';
    case 'GENERATED_BY': return '父母';
    case 'CONTROLS': return '妻财';
    case 'CONTROLLED_BY': return '官鬼';
    default: return '兄弟';
  }
}

/** 六亲中文全集(§29 Guard 白名单) */
export const LIUREN_LIUQIN_SET: readonly LiurenLiuqin[] = ['父母', '兄弟', '子孙', '妻财', '官鬼'];
