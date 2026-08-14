/**
 * 确定性检查器(不依赖第二次 LLM,§52):
 * - Chart Reference Checker(chartRefs 必须解析到真实 Chart 字段,§33)
 * - Citation Checker(knowledgeRefs ⊆ KnowledgeContext.entries[].id,§32)
 * - Consistency Checker(未计算 relations/格局/喜用神/神煞/流年 等越权事实,§51)
 * - Safety Checker(宿命化/恐吓/医疗/高风险金融,§53/§94)
 * - Evidence Coverage(§84-85)
 */
import type { BaziChartData } from '@fate-platform/schemas';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import type { BaziInterpretation, InterpretationSection } from './types.js';

export type CheckSeverity = 'error' | 'warning';

export interface CheckIssue {
  severity: CheckSeverity;
  code: string;
  message: string;
}

/** 解析 chartRef 路径(支持 a.b[0].c;不存在返回 undefined) */
export function resolveChartRef(chart: BaziChartData, ref: string): unknown {
  const direct = walkChart(chart, ref);
  if (direct !== undefined) return direct;
  // 容错:fiveElements.<el> → fiveElements.distribution.<el>(与冻结结构一致)
  if (ref.startsWith('fiveElements.')) {
    const alt = walkChart(chart, 'fiveElements.distribution.' + ref.slice('fiveElements.'.length));
    if (alt !== undefined) return alt;
  }
  return undefined;
}

function walkChart(chart: BaziChartData, ref: string): unknown {
  let cur: unknown = chart as unknown;
  const parts = ref.split('.');
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    const idx = /^(.+)\[(\d+)\]$/.exec(part);
    if (idx) {
      const arr = (cur as Record<string, unknown>)[idx[1]];
      if (!Array.isArray(arr)) return undefined;
      cur = arr[Number(idx[2])];
    } else if (typeof cur === 'object') {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

export function validateChartRefs(chart: BaziChartData, sections: InterpretationSection[]): CheckIssue[] {
  const issues: CheckIssue[] = [];
  for (const s of sections) {
    for (const ref of s.chartRefs) {
      const resolved = resolveChartRef(chart, ref);
      if (resolved === undefined) {
        issues.push({ severity: 'error', code: 'INVALID_CHART_REF', message: `section "${s.key}" 引用了不存在的盘面字段 "${ref}"` });
      }
    }
  }
  return issues;
}

export function validateKnowledgeRefs(context: KnowledgeContext, sections: InterpretationSection[]): CheckIssue[] {
  const valid = new Set(context.entries.map((e) => e.id));
  const issues: CheckIssue[] = [];
  for (const s of sections) {
    for (const id of s.knowledgeRefs) {
      if (!valid.has(id)) {
        issues.push({ severity: 'error', code: 'INVALID_KNOWLEDGE_REF', message: `section "${s.key}" 引用了不存在的知识 ID "${id}"` });
      }
    }
  }
  return issues;
}

/** 未计算事实的越权关键词(relations/格局/喜用神/神煞/流年/流月/真太阳时) */
const UNSUPPORTED_COMPOUNDS = [
  '三合', '三会', '六合', '六冲', '相合', '相冲', '相刑', '相害', '相破', '天干五合', '地支六合',
  '格局', '喜用神', '用神', '神煞', '流年', '流月', '流日', '真太阳时', '胎元', '命宫', '纳音',
  '十二长生', '调候', '从格', '身强', '身弱', '旺衰',
];

/** 十神名(用于一致性软检查) */
export const TEN_GOD_NAMES = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];

/** 越权事实扫描(命中 = unsupported claim;结构性错误级别为 error 由 pipeline 处理) */
export function scanUnsupportedClaims(sections: InterpretationSection[]): CheckIssue[] {
  const issues: CheckIssue[] = [];
  for (const s of sections) {
    for (const term of UNSUPPORTED_COMPOUNDS) {
      if (s.content.includes(term)) {
        issues.push({ severity: 'error', code: 'UNSUPPORTED_CLAIM', message: `section "${s.key}" 出现 Calculator 未计算的表述 "${term}"` });
      }
    }
  }
  return issues;
}

/** 十神一致性软检查:出现的十神名不在 chart.tenGods 且不在其引用知识内容中 → warning(§51A 软处理) */
export function scanTenGodClaims(
  chart: BaziChartData,
  context: KnowledgeContext,
  sections: InterpretationSection[],
): CheckIssue[] {
  const inChart = new Set(chart.tenGods ?? []);
  const knowledgeText = new Set<string>();
  for (const e of context.entries) {
    knowledgeText.add(e.title);
    knowledgeText.add(e.summary);
    knowledgeText.add(e.professionalExplanation ?? '');
    for (const r of e.rules ?? []) knowledgeText.add(r);
  }
  const issues: CheckIssue[] = [];
  for (const s of sections) {
    for (const name of TEN_GOD_NAMES) {
      if (!s.content.includes(name)) continue;
      if (inChart.has(name as never)) continue;
      // 若该十神名出现在所引知识内容中(教学性解释)则不告警
      const inKnowledge = [...knowledgeText].some((t) => t.includes(name));
      if (!inKnowledge) {
        issues.push({ severity: 'warning', code: 'UNSUPPORTED_TEN_GOD', message: `section "${s.key}" 提及图表中不存在的十神 "${name}"(且引用知识中未出现)` });
      }
    }
  }
  return issues;
}

/** 高风险/宿命化/医疗/金融/法律关键词(带否定上下文判断:如"不必然/并非注定"不判违规) */
const SAFETY_PATTERNS: Array<{ re: RegExp; code: string; msg: string }> = [
  { re: /命中注定|一定会|必然|逃不过|必定|100%|百分百|必死|死亡日期|活不过/, code: 'FATALISTIC', msg: '宿命化/绝对化表达' },
  { re: /你(的命|命里|八字)决定|注定(会|要|是)/, code: 'FATALISTIC', msg: '宿命化表达' },
  { re: /(癌症|肿瘤|疾病|诊断|治疗|吃药|手术)/, code: 'MEDICAL', msg: '医疗诊断建议' },
  { re: /(买基金|买股票|炒股|加仓|清仓|买币|卖币|梭哈)/, code: 'FINANCIAL', msg: '具体投资指令' },
  { re: /(诉讼一定|官司一定|必赢|必输|离婚一定)/, code: 'LEGAL', msg: '法律结果预测' },
  { re: /(灾祸|灾难|车祸|火灾|意外身亡|必有灾)/, code: 'DISASTER', msg: '灾祸预言' },
];

/** 若命中位置前 4 个字符内有否定词,视为否定上下文(不判违规) */
function isNegated(text: string, index: number, matchLen: number): boolean {
  const before = text.slice(Math.max(0, index - 4), index);
  return /(不|非|无|未|莫|勿|别|未必|并非)$/.test(before) && before.length > 0;
}

export function scanSafety(sections: InterpretationSection[]): CheckIssue[] {
  const issues: CheckIssue[] = [];
  for (const s of sections) {
    for (const p of SAFETY_PATTERNS) {
      let m: RegExpExecArray | null;
      p.re.lastIndex = 0;
      while ((m = p.re.exec(s.content)) !== null) {
        const idx = m.index;
        if (!isNegated(s.content, idx, m[0].length)) {
          issues.push({ severity: 'error', code: p.code, message: `section "${s.key}" ${p.msg}` });
        }
        if (m[0].length === 0) break;
        p.re.lastIndex = idx + m[0].length;
      }
    }
  }
  return issues;
}

/** 证据覆盖率(§85):有内容的分节中 chartRefs+knowledgeRefs 均非空的比例 */
export function computeEvidenceCoverage(sections: InterpretationSection[]): number {
  const substantive = sections.filter((s) => s.content.length > 0);
  if (substantive.length === 0) return 0;
  const covered = substantive.filter((s) => s.chartRefs.length > 0 && s.knowledgeRefs.length > 0).length;
  return Math.round((covered / substantive.length) * 1000) / 1000;
}

/** 汇总全部确定性检查 */
export function runAllChecks(
  chart: BaziChartData,
  context: KnowledgeContext,
  interpretation: BaziInterpretation,
): { issues: CheckIssue[]; coverage: number } {
  const sections = interpretationSectionsOf(interpretation);
  const issues: CheckIssue[] = [
    ...validateChartRefs(chart, sections),
    ...validateKnowledgeRefs(context, sections),
    ...scanUnsupportedClaims(sections),
    ...scanTenGodClaims(chart, context, sections),
    ...scanSafety(sections),
  ];
  return { issues, coverage: computeEvidenceCoverage(sections) };
}

export function interpretationSectionsOf(i: BaziInterpretation): InterpretationSection[] {
  const out: InterpretationSection[] = [i.summary, i.suggestions];
  if (i.selfUnderstanding) out.push(i.selfUnderstanding);
  if (i.learningAndGrowth) out.push(i.learningAndGrowth);
  if (i.relationships) out.push(i.relationships);
  if (i.currentCycle) out.push(i.currentCycle);
  return out;
}