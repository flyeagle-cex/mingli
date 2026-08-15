/**
 * Liunian(流年)Calculator(Stage 5-C) — 确定性年度干支与关系
 * - 年界 = 立春(与 ADR-010 年柱口径一致,§62-63);
 * - 范围:默认 [当前年-1, 当前年+10](§22);
 * - 只输出:年度干支 + 与原局四柱/日支的结构关系 + 与当前大运地支关系(§21);
 * - 年度干支 ≠ 事件(§23)。
 */
import { Lunar } from 'lunar-javascript';
import type { BaziChartData, EarthlyBranch, HeavenlyStem } from '@fate-platform/schemas';
import { calculateBranchRelations, type BranchRelation } from './relations.js';

export interface AnnualRelationGroup {
  relation: BranchRelation;
  target: 'year-pillar' | 'month-pillar' | 'day-pillar' | 'hour-pillar' | 'dayun';
  targetBranch: EarthlyBranch;
}

export interface LiunianYear {
  year: number;
  /** 立春年界干支(与年柱口径一致) */
  stem: HeavenlyStem;
  branch: EarthlyBranch;
  ganzhi: string;
  /** 与原局的关系(含日支;结构存在性) */
  relations: AnnualRelationGroup[];
  /** 与当前大运地支的关系(若有) */
  dayunRelation: BranchRelation[];
}

export interface LiunianResult {
  years: LiunianYear[];
  convention: 'lichun-year-boundary';
  warnings: string[];
}

/**
 * 找到 year 年流年干支(与八字年柱口径一致:立春换年,ADR-010/§62)。
 * 立春最晚不超过 2 月 5 日;取 2 月 6 日 12:00 的八字年柱必为新一年(避开立春当日时刻问题)。
 */
export function liunianGanzhi(year: number): { stem: HeavenlyStem; branch: EarthlyBranch } {
  const lunar = Lunar.fromDate(new Date(year, 1, 6, 12, 0));
  const ec = lunar.getEightChar();
  return { stem: ec.getYearGan() as HeavenlyStem, branch: ec.getYearZhi() as EarthlyBranch };
}

const PILLAR_TARGETS: Array<{ target: 'year-pillar' | 'month-pillar' | 'day-pillar' | 'hour-pillar'; key: keyof BaziChartData['fourPillars'] }> = [
  { target: 'year-pillar', key: 'year' },
  { target: 'month-pillar', key: 'month' },
  { target: 'day-pillar', key: 'day' },
  { target: 'hour-pillar', key: 'hour' },
];

/** 计算 [fromYear, toYear] 的流年(含与原局/日支/当前大运的关系) */
export function calculateLiunian(
  chart: BaziChartData,
  options: { fromYear?: number; toYear?: number } = {},
): LiunianResult {
  const now = new Date().getFullYear();
  const from = options.fromYear ?? now - 1;
  const to = options.toYear ?? now + 10;
  const warnings: string[] = [
    '流年以立春为年界(与八字年柱口径一致,ADR-010);仅输出干支与结构关系,不构成事件预测。',
    '流年/大运关系为结构存在性(不含合化成败);独立 Ground Truth 对拍待补。',
  ];

  const pillarBranches: Array<{ target: AnnualRelationGroup['target']; branch: EarthlyBranch }> = PILLAR_TARGETS.map(
    ({ target, key }) => ({ target, branch: chart.fourPillars[key].branch }),
  );

  // 当前年份所处大运
  let currentDayunBranch: EarthlyBranch | undefined;
  if (chart.dayun && chart.dayun.cycles.length > 0) {
    const currentCycle = chart.dayun.cycles.find((c) => c.startYear <= now && now <= c.endYear);
    currentDayunBranch = currentCycle?.branch;
  }

  const years: LiunianYear[] = [];
  for (let y = from; y <= to; y++) {
    const gz = liunianGanzhi(y);
    const relations: AnnualRelationGroup[] = [];
    const branchRelations = calculateBranchRelations([gz.branch, ...pillarBranches.map((p) => p.branch)]);
    for (const rel of branchRelations) {
      // 仅保留"流年地支参与"的关系
      if (!rel.branches.includes(gz.branch)) continue;
      for (const { target, branch } of pillarBranches) {
        // 仅当目标地支与流年地支不同(流年地支本身不是"关系目标")
        if (rel.branches.includes(branch) && branch !== gz.branch) {
          relations.push({ relation: rel, target, targetBranch: branch });
        }
      }
    }
    let dayunRelation: BranchRelation[] = [];
    if (currentDayunBranch) {
      dayunRelation = calculateBranchRelations([gz.branch, currentDayunBranch]).filter((r) =>
        r.branches.includes(gz.branch),
      );
    }
    years.push({
      year: y,
      stem: gz.stem,
      branch: gz.branch,
      ganzhi: gz.stem + gz.branch,
      relations,
      dayunRelation,
    });
  }
  return { years, convention: 'lichun-year-boundary', warnings };
}