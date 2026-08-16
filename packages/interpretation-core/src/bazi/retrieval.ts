/**
 * Bazi Knowledge Retrieval(Stage 6-D,WP-E,§12)
 * - 给定 Chart / Feature → Evidence Bundle;
 * - query-aware:按 query 关键词选择相关 evidence(feature 优先);
 * - coverage = 命中规则数 / 相关特征总数(检索覆盖度,非准确率);
 * - methodId=bazi → 只检索 bazi 知识(§13 Cross-Method Isolation);
 * - Knowledge 缺失 → warning,不捏造(§12)。
 */
import type { KnowledgeBase, KnowledgeEntry } from '@fate-platform/knowledge-core';
import { KnowledgeBase as KnowledgeBaseImpl } from '@fate-platform/knowledge-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BaziChartData, BaziFeatureSet, BaziEvidenceItem } from '@fate-platform/schemas';
import type { TopicId } from '../topic-router.js';

/** Bazi 知识库工厂(基于 import.meta.url 定位 repo 根,不依赖 cwd;§WP-E) */
export function createBaziKnowledgeBase(): KnowledgeBaseImpl {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'knowledge', 'bazi');
  return new KnowledgeBaseImpl({ baseDir: root });
}

export interface BaziEvidenceBundle {
  method: 'bazi';
  items: BaziEvidenceItem[];
  coverage: number | null;
  warnings: string[];
}

/** Feature → 候选 rule id 列表(确定性映射;只产出 bazi.* 规则) */
function featureRuleIds(features: BaziFeatureSet): Array<{ ref: string; ruleId: string; priority: number }> {
  const out: Array<{ ref: string; ruleId: string; priority: number }> = [];
  // day master
  out.push({ ref: 'day_master', ruleId: 'bazi.basics.day-master', priority: 0 });
  out.push({ ref: 'day_master.stem', ruleId: 'bazi.stems.' + features.dayMaster.stem, priority: 1 });
  out.push({ ref: 'day_master.element', ruleId: 'bazi.wuxing.' + features.dayMaster.element, priority: 1 });
  // 四柱天干
  for (const [k, stem] of Object.entries({ year: features.fourPillars.year.stem, month: features.fourPillars.month.stem, day: features.fourPillars.day.stem, hour: features.fourPillars.hour.stem })) {
    out.push({ ref: 'pillar.' + k + '.stem', ruleId: 'bazi.stems.' + stem, priority: 2 });
  }
  // 四柱地支
  for (const [k, branch] of Object.entries({ year: features.fourPillars.year.branch, month: features.fourPillars.month.branch, day: features.fourPillars.day.branch, hour: features.fourPillars.hour.branch })) {
    out.push({ ref: 'pillar.' + k + '.branch', ruleId: 'bazi.branches.' + branch, priority: 2 });
  }
  // 五行(数量>0 的元素)
  for (const e of features.elementPresence) out.push({ ref: 'element.' + e, ruleId: 'bazi.wuxing.' + e, priority: 1 });
  // 十神(年/月/时天干对日主)
  out.push({ ref: 'ten_god.year_stem', ruleId: 'bazi.shishen.' + tenGodRuleId(features.tenGods.year), priority: 1 });
  out.push({ ref: 'ten_god.month_stem', ruleId: 'bazi.shishen.' + tenGodRuleId(features.tenGods.month), priority: 1 });
  out.push({ ref: 'ten_god.hour_stem', ruleId: 'bazi.shishen.' + tenGodRuleId(features.tenGods.hour), priority: 1 });
  // 月令/季节
  out.push({ ref: 'branch.month', ruleId: 'bazi.basics.jieqi-month', priority: 0 });
  out.push({ ref: 'branch.month.element', ruleId: 'bazi.wuxing.' + features.monthBranchElement, priority: 1 });
  // 大运(若存在)
  if (features.dayun) {
    out.push({ ref: 'dayun', ruleId: 'bazi.dayun.direction', priority: 1 });
    out.push({ ref: 'dayun', ruleId: 'bazi.dayun.start', priority: 1 });
    out.push({ ref: 'dayun', ruleId: 'bazi.dayun.cycles', priority: 1 });
  }
  return out;
}

/** 十神中文 → 规则 id 后缀 */
function tenGodRuleId(t: string): string {
  const map: Record<string, string> = {
    比肩: 'bijian', 劫财: 'jiecai', 食神: 'shishen', 伤官: 'shangguan',
    偏财: 'piancai', 正财: 'zhengcai', 七杀: 'qisha', 正官: 'zhengguan',
    偏印: 'pianyin', 正印: 'zhengyin',
  };
  return map[t] ?? 'shishen';
}

/** 检索 Evidence Bundle(§12) */
export function retrieveBaziEvidence(
  kb: KnowledgeBase,
  chart: BaziChartData,
  features: BaziFeatureSet,
  opts?: { topicId?: TopicId },
): BaziEvidenceBundle {
  const items: BaziEvidenceItem[] = [];
  const warnings: string[] = [];
  const candidates = featureRuleIds(features).sort((a, b) => a.priority - b.priority);
  if (opts?.topicId && opts.topicId !== 'general') {
    candidates.push({ ref: 'topic', ruleId: 'bazi.topic.' + opts.topicId, priority: 0 });
  } else if (opts?.topicId === 'general') {
    candidates.push({ ref: 'topic', ruleId: 'bazi.topic.general', priority: 0 });
  }
  const seen = new Set<string>();
  for (const c of candidates) {
    if (seen.has(c.ruleId)) continue;
    seen.add(c.ruleId);
    const entry: KnowledgeEntry | undefined = kb.getKnowledgeById(c.ruleId);
    if (!entry) {
      warnings.push('missing evidence rule: ' + c.ruleId);
      continue;
    }
    items.push({
      ruleId: entry.id,
      featureRef: c.ref,
      content: entry.summary,
      sourceRef: entry.sources[0] ?? '',
      confidence: entry.status === 'verified' ? 'high' : 'medium',
      reviewStatus: entry.status,
    });
  }
  const expected = 3 + 8 + features.elementPresence.length + 3 + 2 + (features.dayun ? 3 : 0);
  const coverage = expected > 0 ? items.length / expected : null;
  return { method: 'bazi', items, coverage, warnings };
}

/** Query-aware Evidence Retrieval(§12/WP-E) */
export interface BaziEvidenceRetrievalQuery {
  methodId: string;
  featureIds: string[];
  query?: string;
  limit?: number;
  evidenceTypes?: string[];
}

export interface BaziEvidenceRetrievalResult {
  items: BaziEvidenceItem[];
  coverage: number | null;
  warnings: string[];
  retrievalMetadata: {
    queryTerms: string[];
    matchedRuleIds: string[];
    requestedLimit: number;
    totalRelevantFeatures: number;
  };
}

/** query → 相关关键词(中英;§WP-E) */
function queryTerms(query: string): string[] {
  const q = query.toLowerCase();
  const terms: string[] = [];
  const STEM_ZH: Record<string, string> = {
    甲: 'jia', 乙: 'yi', 丙: 'bing', 丁: 'ding', 戊: 'wu', 己: 'ji', 庚: 'geng', 辛: 'xin', 壬: 'ren', 癸: 'gui',
  };
  const BRANCH_ZH: Record<string, string> = {
    子: 'zi', 丑: 'chou', 寅: 'yin', 卯: 'mao', 辰: 'chen', 巳: 'si', 午: 'wu', 未: 'wei', 申: 'shen', 酉: 'you', 戌: 'xu', 亥: 'hai',
  };
  const ELEMENT_ZH: Record<string, string> = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
  const OTHER: Record<string, string> = { 日主: 'day-master', 四柱: 'four-pillars', 月令: 'jieqi-month', 十神: 'shishen', 比肩: 'bijian', 劫财: 'jiecai', 食神: 'shishen', 伤官: 'shangguan', 偏财: 'piancai', 正财: 'zhengcai', 七杀: 'qisha', 正官: 'zhengguan', 偏印: 'pianyin', 正印: 'zhengyin', 大运: 'dayun', 五行: 'wuxing', 阴阳: 'yin-yang', 干支: 'ganzhi', 天干: 'stems', 地支: 'branches' };
  for (const [k, v] of Object.entries(STEM_ZH)) if (q.includes(k)) terms.push('bazi.stems.' + v);
  for (const [k, v] of Object.entries(BRANCH_ZH)) if (q.includes(k)) terms.push('bazi.branches.' + v);
  for (const [k, v] of Object.entries(ELEMENT_ZH)) if (q.includes(k)) terms.push('bazi.wuxing.' + v);
  for (const [k, v] of Object.entries(OTHER)) if (q.includes(k)) terms.push('bazi.' + v);
  return [...new Set(terms)];
}

/** ruleId 是否与 query 相关 */
function ruleMatches(ruleId: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const r = ruleId.toLowerCase();
  return terms.some((t) => r.includes(t));
}

/** query-aware 检索(§WP-E;methodId=bazi 强制) */
export function retrieveBaziEvidenceByQuery(
  kb: KnowledgeBase,
  chart: BaziChartData,
  features: BaziFeatureSet,
  query: BaziEvidenceRetrievalQuery,
): BaziEvidenceRetrievalResult {
  if (query.methodId !== 'bazi') {
    throw new Error('retrieveBaziEvidenceByQuery: methodId 必须为 bazi(§13 隔离)');
  }
  const bundle = retrieveBaziEvidence(kb, chart, features);
  const terms = query.query ? queryTerms(query.query) : [];
  const limit = query.limit ?? 6;
  const selected: BaziEvidenceItem[] = [];
  const matched: string[] = [];
  for (const item of bundle.items) {
    if (selected.length >= limit) break;
    if (terms.length === 0 || ruleMatches(item.ruleId, terms) || terms.some((t) => item.featureRef.includes(t))) {
      selected.push(item);
      matched.push(item.ruleId);
    }
  }
  // 保守:无匹配时给基础规则(日主/月令/四柱)而非空
  if (selected.length === 0 && terms.length > 0) {
    for (const item of bundle.items) {
      if (item.ruleId.includes('day-master') || item.ruleId.includes('jieqi-month') || item.ruleId.includes('four-pillars')) {
        selected.push(item); matched.push(item.ruleId);
        if (selected.length >= 3) break;
      }
    }
    if (selected.length === 0) { selected.push(bundle.items[0]); matched.push(bundle.items[0].ruleId); }
  }
  const totalRelevant = bundle.items.length;
  const coverage = totalRelevant > 0 ? selected.length / totalRelevant : null;
  const warnings = bundle.warnings;
  if (selected.length === 0) warnings.push('evidence missing for query: ' + query.query);
  return {
    items: selected,
    coverage,
    warnings,
    retrievalMetadata: {
      queryTerms: terms,
      matchedRuleIds: matched,
      requestedLimit: limit,
      totalRelevantFeatures: totalRelevant,
    },
  };
}