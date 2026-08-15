/**
 * KnowledgeContext 构建(供 Stage 5 LLM 输入准备)
 * - 可解释选中原因(chartReferences.reason);
 * - 默认排除 DRAFT 条目(§92);
 * - 长度控制(entries ≤ 12,§62);
 * - Knowledge 失败不影响 Calculator(§53:本层只消费 Calculator output)。
 */
import type { BaziChartData } from '@fate-platform/schemas';
import type { KnowledgeBase } from './loader.js';
import { mapChartToKnowledgeRefs } from './mapping.js';
import type { KnowledgeContext, KnowledgeEntry } from './types.js';

export const CONTEXT_ENTRY_LIMIT = 12;

export function buildKnowledgeContext(
  kb: KnowledgeBase,
  chart: BaziChartData,
  options: { preferTopics?: string[] } = {},
): KnowledgeContext {
  const warnings: string[] = [...kb.loadWarnings];

  const { refs, warnings: mapWarnings } = mapChartToKnowledgeRefs(chart);
  warnings.push(...mapWarnings);

  // 解析引用 → 条目(默认排除 DRAFT)
  // preferTopics(Stage 5-C 关系域):指定主题的条目优先保留,避免被 CONTEXT_ENTRY_LIMIT 截断
  const preferTopics = options.preferTopics ?? [];
  const preferRe = preferTopics.length > 0 ? new RegExp('^bazi\\.(' + preferTopics.join('|') + ')\\.') : null;
  const entries: KnowledgeEntry[] = [];
  const sourceIds = new Set<string>();
  const refsSorted = preferRe
    ? [...refs].sort((a, b) => (preferRe.test(a.id) ? -1 : 0) - (preferRe.test(b.id) ? -1 : 0))
    : refs;
  for (const ref of refsSorted) {
    const entry = kb.getKnowledgeById(ref.id);
    if (!entry) {
      warnings.push(`knowledge coverage missing: entry "${ref.id}"`);
      continue;
    }
    if (entry.status === 'draft') {
      warnings.push(`entry ${ref.id} is DRAFT, excluded from context`);
      continue;
    }
    if (entry.status === 'blocked') {
      warnings.push(`entry ${ref.id} is BLOCKED, excluded from context`);
      continue;
    }
    if (!entries.some((e) => e.id === entry.id)) entries.push(entry);
    for (const s of entry.sources) sourceIds.add(s);
    if (entries.length >= CONTEXT_ENTRY_LIMIT) break;
  }

  const sources = [...sourceIds]
    .map((id) => kb.getSource(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return {
    method: 'bazi',
    chartReferences: refs,
    entries,
    sources,
    coverage: coverageOf(kb),
    warnings,
  };
}

/** 知识覆盖率(§41):按冻结口径核对条目存在性 */
export function coverageOf(kb: KnowledgeBase): Record<string, string> {
  const ids = new Set(kb.entries.keys());
  const count = (prefix: string, expected: number) => {
    const n = [...ids].filter((id) => id.startsWith(prefix)).length;
    return `${n}/${expected}`;
  };
  return {
    basics: count('bazi.basics.', 8),
    stems: count('bazi.stems.', 10),
    branches: count('bazi.branches.', 12),
    wuxing: count('bazi.wuxing.', 5),
    shishen: count('bazi.shishen.', 10),
    relations: count('bazi.relations.', 9),
    calendar: count('bazi.calendar.', 4),
    dayun: count('bazi.dayun.', 5),
    fourPillars: ids.has('bazi.basics.four-pillars') ? '1/1' : '0/1',
  };
}