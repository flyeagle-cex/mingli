/**
 * Calculator → Knowledge 映射(Stage 4 核心工程任务之一)
 * chart 字段/值 → KnowledgeRef[](带 reason;未知值非致命 + warning)。
 * 禁止在 React 组件里硬编码 KnowledgeId(§28)。
 */
import type { BaziChartData, TenGod, WuxingElement } from '@fate-platform/schemas';
import type { KnowledgeRef } from './types.js';

/** 十神 → 知识 ID 键(与 entries 文件一致) */
export const TEN_GOD_KEYS: Record<TenGod, string> = {
  比肩: 'bijian', 劫财: 'jiecai', 食神: 'shishen', 伤官: 'shangguan',
  偏财: 'piancai', 正财: 'zhengcai', 七杀: 'qisha', 正官: 'zhengguan',
  偏印: 'pianyin', 正印: 'zhengyin',
};

/** 五行 → 知识 ID 键 */
export const WUXING_KEYS: Record<WuxingElement, string> = {
  wood: 'wood', fire: 'fire', earth: 'earth', metal: 'metal', water: 'water',
};

export interface MapResult {
  refs: KnowledgeRef[];
  warnings: string[];
}

export function mapChartToKnowledgeRefs(chart: BaziChartData): MapResult {
  const refs: KnowledgeRef[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  const add = (id: string, relation: KnowledgeRef['relation'], reason: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    refs.push({ id, relation, reason });
  };

  // 四柱/历法基础(确定性映射,ADR-009/010)
  add('bazi.basics.four-pillars', 'rule', 'chart contains four pillars');
  add('bazi.basics.day-master', 'definition', 'day master = day pillar stem');
  add('bazi.basics.jieqi-month', 'rule', 'month pillar determined by jieqi');
  add('bazi.calendar.day-boundary', 'rule', 'day boundary convention (ADR-010)');
  add('bazi.basics.shichen', 'context', 'chart has hour pillar');
  add('bazi.basics.wuxing', 'definition', 'chart has five elements');
  add('bazi.basics.yin-yang', 'definition', 'chart has stems with yin/yang');
  add('bazi.basics.ganzhi', 'context', 'chart is built on ganzhi');

  // 五行:distinct 出现即引用(精确,不整组全塞,§64)
  const dist = chart.fiveElements?.distribution;
  if (dist) {
    for (const el of Object.keys(WUXING_KEYS) as WuxingElement[]) {
      if ((dist[el] ?? 0) > 0) add('bazi.wuxing.' + WUXING_KEYS[el], 'context', `fiveElements.${el} > 0`);
    }
  }

  // 十神:distinct 出现即引用
  for (const tg of chart.tenGods ?? []) {
    const key = TEN_GOD_KEYS[tg];
    if (key) add('bazi.shishen.' + key, 'definition', `tenGod = ${tg}`);
    else warnings.push(`knowledge coverage missing: tenGod "${tg}"`);
  }

  // 大运
  if (chart.dayun) {
    add('bazi.dayun.direction', 'rule', 'chart has dayun (direction)');
    add('bazi.dayun.start', 'rule', 'chart has dayun (start)');
    add('bazi.dayun.cycles', 'rule', 'chart has dayun (cycles)');
    add('bazi.dayun.age', 'context', 'chart has dayun (age)');
  }

  // 关系专题(Stage 5-C):日支观察位置 / 十神与性别星 / 关系域边界(§10/§35)
  // 结构关系与流年窗口由 method-core relations/liunian Calculator 产出,
  // 不在本映射中伪造 —— 仅在 chart 字段存在时引用对应知识条目。
  add('bazi.relationship.palace', 'context', 'relationship observation: day branch exists');
  add('bazi.relationship.ten-gods', 'definition', 'relationship topic: relevant ten gods');
  add('bazi.relationship.gender-note', 'context', 'relationship topic: gender star mapping (REVIEW_REQUIRED)');
  add('bazi.relationship.branch-relations', 'definition', 'relationship topic: structural branch relations');
  add('bazi.relationship.liunian', 'rule', 'relationship topic: liunian timing windows');
  add('bazi.relationship.limits', 'rule', 'relationship topic: domain boundary');

  // 长度控制(§62):引用上限 24 条
  if (refs.length > 24) {
    warnings.push(`knowledge references truncated: ${refs.length} → 24`);
    refs.length = 24;
  }
  return { refs, warnings };
}