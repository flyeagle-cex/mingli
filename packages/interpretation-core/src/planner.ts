/**
 * Interpretation Planner(§35-37):代码优先生成计划(不让 LLM 决定全部结构)
 * - facts to use:来自 Chart 的真实字段;
 * - knowledge IDs:来自 KnowledgeContext(确定检索结果);
 * - excluded claims:relations/格局/喜用神/神煞/流年 等;
 * - cautions:Dayun 未完全验证等。
 */
import type { BaziChartData } from '@fate-platform/schemas';
import type { KnowledgeContext } from '@fate-platform/knowledge-core';
import type { InterpretationMode } from './types.js';

export interface InterpretationPlan {
  mode: InterpretationMode;
  /** 计划包含的分节 */
  sections: Array<{ key: string; title: string; facts: string[]; knowledgeIds: string[] }>;
  /** 每节注意项 */
  cautions: string[];
  /** 禁止主张 */
  excludedClaims: string[];
  /** 是否使用大运(dayun 存在) */
  usesDayun: boolean;
}

export function buildInterpretationPlan(chart: BaziChartData, context: KnowledgeContext, mode: InterpretationMode): InterpretationPlan {
  const knowledgeIds = context.entries.map((e) => e.id);
  const hasDayun = Boolean(chart.dayun);
  const dayStem = chart.fourPillars.day.stem;

  const sections: InterpretationPlan['sections'] = [
    { key: 'summary', title: '核心摘要', facts: ['fourPillars', 'fiveElements', 'tenGods'], knowledgeIds: pick(knowledgeIds, ['bazi.basics.bazi', 'bazi.basics.four-pillars', 'bazi.basics.day-master']) },
    { key: 'selfUnderstanding', title: '自我观察', facts: ['tenGods', 'fiveElements', 'fourPillars.day'], knowledgeIds: pick(knowledgeIds, ['bazi.basics.day-master', 'bazi.basics.wuxing']) },
    { key: 'learningAndGrowth', title: '学习与成长', facts: ['tenGods', 'fiveElements'], knowledgeIds: pick(knowledgeIds, ['bazi.basics.wuxing', 'bazi.shishen.']) },
  ];
  if (mode !== 'simple') {
    sections.push({ key: 'relationships', title: '人际互动', facts: ['tenGods', 'fiveElements'], knowledgeIds: pick(knowledgeIds, ['bazi.basics.day-master', 'bazi.shishen.']) });
  }
  if (hasDayun && mode !== 'simple') {
    sections.push({ key: 'currentCycle', title: '当前大运的传统观察角度', facts: ['dayun.direction', 'dayun.startAge', 'dayun.cycles'], knowledgeIds: pick(knowledgeIds, ['bazi.dayun.']) });
  }
  sections.push({ key: 'suggestions', title: '行动建议', facts: ['tenGods', 'fiveElements'], knowledgeIds: pick(knowledgeIds, ['bazi.basics.', 'bazi.wuxing.']) });

  const cautions: string[] = [];
  if (hasDayun) cautions.push('当前大运数据来自尚在继续独立验证中的排盘模块,表述须非绝对(§49)');
  cautions.push('所有表述为非决定论;不得给出具体行动指令(如退学/创业/投资)');

  return {
    mode,
    sections,
    cautions,
    excludedClaims: ['relations(合冲刑害破/三合/三会)', '格局', '身强身弱', '喜用神', '神煞', '流年/流月', '真太阳时', '寿命/疾病/灾祸预测', '投资/赌博/诉讼等具体指令'],
    usesDayun: hasDayun,
  };
}

/** 从可用知识 ID 中按前缀挑选(≤4 个,保持上下文受控) */
function pick(all: string[], patterns: string[]): string[] {
  const out: string[] = [];
  for (const p of patterns) {
    const hit = all.find((id) => p.endsWith('.') ? id.startsWith(p) : id === p);
    if (hit && !out.includes(hit)) out.push(hit);
    if (out.length >= 4) break;
  }
  return out;
}

export { dayStemOf };
function dayStemOf(chart: BaziChartData): string {
  return chart.fourPillars.day.stem;
}
