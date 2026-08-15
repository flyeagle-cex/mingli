/**
 * Branch Relations Calculator(Stage 5-C) — 确定性结构关系
 * 只计算"结构关系是否存在"(六合/六冲/三合/三会/刑/害/破),不计算合化成败(§18-19)。
 * 规则表为标准结构(与 knowledge/bazi/entries/relations 一致);双向一致(§60)。
 */
import type { EarthlyBranch } from '@fate-platform/schemas';
import type { EvidenceEntry } from '../adapter.js';

export type RelationType = 'combination' | 'clash' | 'punishment' | 'harm' | 'break' | 'triad' | 'triad-gathering';

export interface BranchRelation {
  /** 关系类型(六合/六冲/刑/害/破/三合/三会) */
  type: RelationType;
  /** 参与地支(2 或 3 个;无方向性) */
  branches: EarthlyBranch[];
  /** 规则 ID(可追踪) */
  ruleId: string;
  /** 来源引用(知识条目/传统结构表) */
  sourceRef: string;
  status: 'structural';
}

const ZHI: EarthlyBranch[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 六合(两两) */
const LIU_HE: Array<[EarthlyBranch, EarthlyBranch]> = [
  ['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未'],
];
/** 六冲(两两) */
const LIU_CHONG: Array<[EarthlyBranch, EarthlyBranch]> = [
  ['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥'],
];
/** 三合(三支) */
const SAN_HE: Array<{ branches: EarthlyBranch[]; element: string }> = [
  { branches: ['申', '子', '辰'], element: 'water' },
  { branches: ['亥', '卯', '未'], element: 'wood' },
  { branches: ['寅', '午', '戌'], element: 'fire' },
  { branches: ['巳', '酉', '丑'], element: 'metal' },
];
/** 三会(三支) */
const SAN_HUI: Array<{ branches: EarthlyBranch[]; element: string }> = [
  { branches: ['寅', '卯', '辰'], element: 'wood' },
  { branches: ['巳', '午', '未'], element: 'fire' },
  { branches: ['申', '酉', '戌'], element: 'metal' },
  { branches: ['亥', '子', '丑'], element: 'water' },
];
/** 刑(结构组合:子卯 / 寅巳申 / 丑戌未 / 辰午酉亥自刑) */
const XING: Array<[EarthlyBranch, EarthlyBranch]> = [
  ['子', '卯'],
  ['寅', '巳'], ['巳', '申'], ['申', '寅'],
  ['丑', '戌'], ['戌', '未'], ['未', '丑'],
  ['辰', '辰'], ['午', '午'], ['酉', '酉'], ['亥', '亥'],
];
/** 害(两两) */
const HAI: Array<[EarthlyBranch, EarthlyBranch]> = [
  ['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌'],
];
/** 破(两两) */
const PO: Array<[EarthlyBranch, EarthlyBranch]> = [
  ['子', '酉'], ['丑', '辰'], ['寅', '亥'], ['卯', '午'], ['巳', '申'], ['未', '戌'],
];

export const RELATION_RULE_SOURCE =
  '传统地支关系结构表(六合/六冲/三合/三会/刑/害/破);结构存在性,不含合化成败口径';

function pairKey(a: EarthlyBranch, b: EarthlyBranch): string {
  return [a, b].sort((x, y) => ZHI.indexOf(x) - ZHI.indexOf(y)).join('');
}

function countOf(branch: EarthlyBranch, list: EarthlyBranch[]): number {
  return list.filter((b) => b === branch).length;
}

function hasBoth(a: EarthlyBranch, b: EarthlyBranch, list: EarthlyBranch[]): boolean {
  if (a === b) return countOf(a, list) >= 2; // 自刑需该支出现两次
  return list.includes(a) && list.includes(b);
}

function hasAll(triple: EarthlyBranch[], set: Set<EarthlyBranch>): boolean {
  return triple.every((b) => set.has(b));
}

function asBranch(v: string): EarthlyBranch {
  if (!(ZHI as string[]).includes(v)) throw new Error('illegal branch ' + v);
  return v as EarthlyBranch;
}

export function isValidBranch(v: unknown): v is EarthlyBranch {
  return typeof v === 'string' && (ZHI as string[]).includes(v);
}

/**
 * 计算一组地支之间的全部结构关系(去重;无方向,§60)。
 * @param branches 输入地支(通常为四柱地支 + 流年/大运地支)
 */
export function calculateBranchRelations(branches: EarthlyBranch[]): BranchRelation[] {
  const out: BranchRelation[] = [];
  const seen = new Set<string>();
  const push = (type: RelationType, parts: EarthlyBranch[], ruleId: string) => {
    const sorted = [...parts].sort((a, b) => ZHI.indexOf(a) - ZHI.indexOf(b));
    const key = type + ':' + sorted.join('');
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ type, branches: sorted, ruleId, sourceRef: RELATION_RULE_SOURCE, status: 'structural' });
  };

  for (const [a, b] of LIU_HE) if (hasBoth(a, b, branches)) push('combination', [a, b], 'bazi.relation.liuhe');
  for (const [a, b] of LIU_CHONG) if (hasBoth(a, b, branches)) push('clash', [a, b], 'bazi.relation.liuchong');
  for (const [a, b] of XING) if (hasBoth(a, b, branches)) push('punishment', [a, b], 'bazi.relation.xing');
  for (const [a, b] of HAI) if (hasBoth(a, b, branches)) push('harm', [a, b], 'bazi.relation.hai');
  for (const [a, b] of PO) if (hasBoth(a, b, branches)) push('break', [a, b], 'bazi.relation.po');
  const distinct = new Set(branches);
  for (const t of SAN_HE) if (hasAll(t.branches, distinct)) push('triad', t.branches, 'bazi.relation.sanhe');
  for (const t of SAN_HUI) if (hasAll(t.branches, distinct)) push('triad-gathering', t.branches, 'bazi.relation.sanhui');

  out.sort((x, y) => x.type.localeCompare(y.type) || x.branches.join('').localeCompare(y.branches.join('')));
  return out;
}

/** 两个地支间是否存在指定类型关系(便捷查询) */
export function relationBetween(a: EarthlyBranch, b: EarthlyBranch): BranchRelation[] {
  return calculateBranchRelations([a, b]);
}

/** 关系 Evidence 条目(§17) */
export function relationsEvidence(relations: BranchRelation[]): EvidenceEntry[] {
  return relations.map((r, i) => ({
    knowledgeId: 'bazi-rel-' + String(i + 1).padStart(3, '0'),
    rule: `地支 ${r.branches.join('、')} 存在 ${RELATION_TYPE_LABEL[r.type]}(${r.ruleId};结构存在性,不含合化)`,
    source: r.sourceRef,
    sourceType: 'project-rule',
    confidence: 'high',
    relevance: 1,
  }));
}

export const RELATION_TYPE_LABEL: Record<RelationType, string> = {
  combination: '六合',
  clash: '六冲',
  punishment: '刑',
  harm: '害',
  break: '破',
  triad: '三合',
  'triad-gathering': '三会',
};

export { ZHI, asBranch };