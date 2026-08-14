/**
 * bazi Mapper:外部库输出 → BaziChartData(确定性映射)
 * 禁止把第三方对象直接透传(ADR-009 §2.4)。
 */
import type {
  BaziChartData,
  BaziFourPillars,
  EarthlyBranch,
  HeavenlyStem,
  TenGod,
  WuxingElement,
} from '@fate-platform/schemas';
import {
  BRANCH_MAIN_QI,
  EARTHLY_BRANCHES,
  HEAVENLY_STEMS,
  STEM_ELEMENT,
  tenGodOf,
} from './constants.js';

export interface PillarStrings {
  yearStem: string;
  yearBranch: string;
  monthStem: string;
  monthBranch: string;
  dayStem: string;
  dayBranch: string;
  timeStem: string;
  timeBranch: string;
}

export function asStem(v: string): HeavenlyStem {
  if (!(HEAVENLY_STEMS as readonly string[]).includes(v)) {
    throw new Error(`bazi mapper: 非法天干 "${v}"`);
  }
  return v as HeavenlyStem;
}

export function asBranch(v: string): EarthlyBranch {
  if (!(EARTHLY_BRANCHES as readonly string[]).includes(v)) {
    throw new Error(`bazi mapper: 非法地支 "${v}"`);
  }
  return v as EarthlyBranch;
}

/** 外部库四柱字符串 → 冻结 BaziFourPillars */
export function mapFourPillars(p: PillarStrings): BaziFourPillars {
  return {
    year: { stem: asStem(p.yearStem), branch: asBranch(p.yearBranch) },
    month: { stem: asStem(p.monthStem), branch: asBranch(p.monthBranch) },
    day: { stem: asStem(p.dayStem), branch: asBranch(p.dayBranch) },
    hour: { stem: asStem(p.timeStem), branch: asBranch(p.timeBranch) },
  };
}

/**
 * 五行分布语义(Stage 3-A 明确口径):
 * 仅统计四柱 8 字 = 天干×4(按天干五行)+ 地支×4(按地支本气五行),共 8 个字符。
 * 不含藏干;含地支本气。此项为确定性计数,不做强弱/喜用判定。
 */
export function mapFiveElements(pillars: BaziFourPillars): Record<WuxingElement, number> {
  const dist: Record<WuxingElement, number> = {
    wood: 0, fire: 0, earth: 0, metal: 0, water: 0,
  };
  const add = (e: WuxingElement) => { dist[e] += 1; };
  for (const key of ['year', 'month', 'day', 'hour'] as const) {
    add(STEM_ELEMENT[pillars[key].stem]);
    add(BRANCH_MAIN_QI[pillars[key].branch]);
  }
  return dist;
}

/**
 * 十神语义(Stage 3-A 明确口径):
 * 四柱天干对日主(日干)的十神;日干对自身 = 比肩。
 * 不含地支藏干十神(藏干十神留待后续阶段)。
 */
export function mapTenGods(dayStem: HeavenlyStem, pillars: BaziFourPillars): TenGod[] {
  return [
    tenGodOf(dayStem, pillars.year.stem),
    tenGodOf(dayStem, pillars.month.stem),
    tenGodOf(dayStem, pillars.day.stem), // 日干对自身 = 比肩
    tenGodOf(dayStem, pillars.hour.stem),
  ];
}

/** 由四柱 + 十神组装 BaziChartData(冻结结构) */
export function toBaziChartData(
  pillars: BaziFourPillars,
  dayStem: HeavenlyStem,
): BaziChartData {
  return {
    fourPillars: pillars,
    fiveElements: { distribution: mapFiveElements(pillars) },
    tenGods: mapTenGods(dayStem, pillars),
  };
}