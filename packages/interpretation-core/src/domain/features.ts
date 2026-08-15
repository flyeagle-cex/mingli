/**
 * Relationship Features(Stage 5-C) — 代码产生的专题特征(§8-11/§24-26)
 * 全部派生自确定性 Calculator:日支观察位置 / 关系十神(性别口径 REVIEW_REQUIRED)/
 * 地支结构关系(relations calculator)/ 大运窗口 / 流年窗口(attentionLevel + evidenceStrength)。
 */
import type { BaziChartData, EarthlyBranch } from '@fate-platform/schemas';
import { calculateBranchRelations, calculateLiunian, type BranchRelation, type LiunianYear } from '@fate-platform/method-core';

export interface RelationshipTenGodFeature {
  name: string;
  /** 传统性别口径(男妻财/女官杀)未在项目冻结 → REVIEW_REQUIRED(§12) */
  genderStarMapping: 'REVIEW_REQUIRED';
}

export interface TimingWindow {
  year: number;
  ganzhi: string;
  annualFacts: string[];
  dayunFacts: string[];
  natalFacts: string[];
  relationFacts: string[];
  attentionLevel: 'low' | 'medium' | 'high';
  evidenceStrength: 'limited' | 'moderate' | 'strong';
}

export interface RelationshipFeatures {
  /** 传统关系专题观察位置 = 日支(§10) */
  relationshipPalace: { branch: EarthlyBranch; label: string };
  dayPillar: string;
  relevantTenGods: RelationshipTenGodFeature[];
  /** 四柱内部全部结构关系 */
  branchRelations: BranchRelation[];
  /** 日支参与的关系(关系专题最相关) */
  dayBranchRelations: BranchRelation[];
  currentDayun: { direction: 'forward' | 'backward'; startAge: number; currentCycle?: string } | null;
  /** 流年窗口(有界:当前年-1..+10;立春年界) */
  timingWindows: TimingWindow[];
  evidence: string[];
  warnings: string[];
}

const DAY_BRANCH_LABEL = '在传统八字体系中,日支常被作为关系专题的观察位置之一(§10)';

function attentionOf(year: LiunianYear): TimingWindow['attentionLevel'] {
  const dayRelated = year.relations.some((r) => r.target === 'day-pillar');
  // high:流年地支与日支(关系专题观察位置)存在任何结构关系 —— 关系话题最相关信号
  if (dayRelated) return 'high';
  if (year.relations.length + year.dayunRelation.length >= 1) return 'medium';
  return 'low';
}

function evidenceStrengthOf(year: LiunianYear): TimingWindow['evidenceStrength'] {
  const count = year.relations.length + year.dayunRelation.length;
  if (count >= 3) return 'strong';
  if (count >= 1) return 'moderate';
  return 'limited';
}

/** 从已计算 Chart 派生 Relationship Features(不重新调用整个 Calculator,§77) */
export function extractRelationshipFeatures(chart: BaziChartData): RelationshipFeatures {
  const branches = [
    chart.fourPillars.year.branch,
    chart.fourPillars.month.branch,
    chart.fourPillars.day.branch,
    chart.fourPillars.hour.branch,
  ];
  const branchRelations = calculateBranchRelations(branches);
  const dayBranch = chart.fourPillars.day.branch;
  const dayBranchRelations = branchRelations.filter((r) => r.branches.includes(dayBranch));

  // 关系十神:现有十神 + 性别口径标记(§11-12)
  const relevantTenGods: RelationshipTenGodFeature[] = (chart.tenGods ?? []).map((name) => ({
    name,
    genderStarMapping: 'REVIEW_REQUIRED',
  }));

  // 大运窗口
  let currentDayun: RelationshipFeatures['currentDayun'] = null;
  if (chart.dayun && chart.dayun.cycles.length > 0) {
    const now = new Date().getFullYear();
    const current = chart.dayun.cycles.find((c) => c.startYear <= now && now <= c.endYear);
    currentDayun = {
      direction: chart.dayun.direction,
      startAge: chart.dayun.startAge,
      currentCycle: current ? current.stem + current.branch + '(' + current.startAge + '-' + current.endAge + '岁)' : undefined,
    };
  }

  // 流年窗口
  const liunian = calculateLiunian(chart);
  const timingWindows: TimingWindow[] = liunian.years.map((y) => ({
    year: y.year,
    ganzhi: y.ganzhi,
    annualFacts: ['流年干支:' + y.ganzhi + '(立春年界)'],
    dayunFacts: y.dayunRelation.length
      ? y.dayunRelation.map((r) => '与当前大运地支存在' + relTypeLabel(r.type))
      : [],
    natalFacts: y.relations.map((r) => '与原局' + targetLabel(r.target) + '(' + r.targetBranch + ')存在' + relTypeLabel(r.relation.type)),
    relationFacts: y.relations.map((r) => r.relation.branches.join('、') + ' ' + relTypeLabel(r.relation.type) + '(' + r.relation.ruleId + ')'),
    attentionLevel: attentionOf(y),
    evidenceStrength: evidenceStrengthOf(y),
  }));

  const warnings = [
    ...liunian.warnings,
    '性别相关关系星(男命妻财/女命官杀等)口径未在项目冻结 → REVIEW_REQUIRED,不据此作性别刻板结论(§12)。',
  ];
  if (!chart.dayun) warnings.push('未提供性别或无大运,关系时间观察仅限流年窗口(无大运背景)。');

  return {
    relationshipPalace: { branch: dayBranch, label: DAY_BRANCH_LABEL },
    dayPillar: chart.fourPillars.day.stem + chart.fourPillars.day.branch,
    relevantTenGods,
    branchRelations,
    dayBranchRelations,
    currentDayun,
    timingWindows,
    evidence: [
      'relationshipPalace = 日支(' + dayBranch + ')',
      'dayBranchRelations = ' + dayBranchRelations.map((r) => r.type + ':' + r.branches.join('')).join(',') || 'none',
      'timingWindows = ' + timingWindows.filter((w) => w.attentionLevel !== 'low').map((w) => w.year + '@' + w.attentionLevel).join(',') || 'none',
    ],
    warnings,
  };
}

export function relTypeLabel(t: string): string {
  const map: Record<string, string> = { combination: '六合', clash: '六冲', punishment: '刑', harm: '害', break: '破', triad: '三合', 'triad-gathering': '三会' };
  return map[t] ?? t;
}

function targetLabel(t: string): string {
  const map: Record<string, string> = { 'year-pillar': '年支', 'month-pillar': '月支', 'day-pillar': '日支', 'hour-pillar': '时支', dayun: '大运地支' };
  return map[t] ?? t;
}