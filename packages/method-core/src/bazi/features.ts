/**
 * Bazi Feature Extractor(Stage 6-D,WP-C,§10)
 * 把 Calculator 纯事实 → 确定性 Feature Layer(非 LLM)。
 * same chart → same features;pure/deterministic/unit-testable;只读 Chart,绝不修改。
 * Feature 层禁止出现人生结论(事业/婚姻/富贵/灾祸)——那些属于解释层。
 */
import type { BaziChartData, BaziFeatureSet, EarthlyBranch, HeavenlyStem, TenGod, WuxingElement } from '@fate-platform/schemas';
import { STEM_ELEMENT, STEM_YIN_YANG, BRANCH_MAIN_QI, tenGodOf } from './constants.js';

const STEMS: readonly HeavenlyStem[] = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES: readonly EarthlyBranch[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const SEASON_OF_BRANCH: Record<EarthlyBranch, 'spring' | 'summer' | 'autumn' | 'winter'> = {
  寅: 'spring', 卯: 'spring', 辰: 'spring',
  巳: 'summer', 午: 'summer', 未: 'summer',
  申: 'autumn', 酉: 'autumn', 戌: 'autumn',
  亥: 'winter', 子: 'winter', 丑: 'winter',
};

/** 确定性 Feature 白名单(§10:Interpretation 只能引用) */
export function baziFeatureIds(f: BaziFeatureSet): string[] {
  const out = [
    'bazi.day_master',
    'bazi.four_pillars',
    'bazi.element.balance',
    'bazi.branch.month',
    'bazi.ten_god.year_stem',
    'bazi.ten_god.month_stem',
    'bazi.ten_god.day_stem',
    'bazi.ten_god.hour_stem',
    'bazi.yinyang.balance',
    'bazi.season',
  ];
  for (const e of f.elementPresence) out.push('bazi.element.' + e);
  if (f.dayun) out.push('bazi.dayun');
  return out;
}

/** 提取 Feature(§10;确定性;不得修改 chart) */
export function extractBaziFeatures(chart: BaziChartData): BaziFeatureSet {
  const fourPillars = chart.fourPillars;
  const dayStem = fourPillars.day.stem;
  const dayMaster = {
    stem: dayStem,
    element: STEM_ELEMENT[dayStem],
    yinYang: STEM_YIN_YANG[dayStem],
  };

  const fiveElementCounts: Record<WuxingElement, number> = chart.fiveElements?.distribution
    ? { ...chart.fiveElements.distribution }
    : { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const elementPresence: WuxingElement[] = (Object.keys(fiveElementCounts) as WuxingElement[]).filter((k) => fiveElementCounts[k] > 0);

  const pillarStems: Array<{ key: 'year' | 'month' | 'day' | 'hour'; stem: HeavenlyStem }> = [
    { key: 'year', stem: fourPillars.year.stem },
    { key: 'month', stem: fourPillars.month.stem },
    { key: 'day', stem: fourPillars.day.stem },
    { key: 'hour', stem: fourPillars.hour.stem },
  ];
  const yangCount = pillarStems.filter((x) => STEM_YIN_YANG[x.stem] === 'yang').length;

  // 十神:优先用 Calculator 输出(确定性),fallback 用 tenGodOf(同表)
  const t = chart.tenGods ?? [
    tenGodOf(dayStem, fourPillars.year.stem),
    tenGodOf(dayStem, fourPillars.month.stem),
    tenGodOf(dayStem, fourPillars.day.stem),
    tenGodOf(dayStem, fourPillars.hour.stem),
  ];
  const tenGods = { year: t[0], month: t[1], day: t[2], hour: t[3] } as Record<'year' | 'month' | 'day' | 'hour', TenGod>;

  const monthBranch = fourPillars.month.branch;
  const monthBranchElement = BRANCH_MAIN_QI[monthBranch];
  const season = SEASON_OF_BRANCH[monthBranch];

  const dayun = chart.dayun
    ? { direction: chart.dayun.direction, startAge: chart.dayun.startAge, cycleCount: chart.dayun.cycles.length }
    : undefined;

  const f: BaziFeatureSet = {
    dayMaster,
    fourPillars,
    fiveElementCounts,
    elementPresence,
    yinYangBalance: { yang: yangCount, yin: 4 - yangCount },
    tenGods,
    monthBranch,
    monthBranchElement,
    season,
    dayun,
    featureIds: [],
  };
  f.featureIds = baziFeatureIds(f);
  return f;
}

export { STEMS, BRANCHES };
