/**
 * Liuren Knowledge Retrieval(Stage 6-E,WP-E,§16)
 * - query-aware:按 query 关键词选择相关 evidence(feature 优先);
 * - coverage = 命中规则数/相关特征总数(检索覆盖度,非准确率);
 * - methodId=liuren → 只检索 liuren 知识(§17 三 Method 隔离);
 * - Knowledge 缺失 → warning,不捏造。
 */
import type { KnowledgeBase, KnowledgeEntry } from '@fate-platform/knowledge-core';
import { KnowledgeBase as KnowledgeBaseImpl } from '@fate-platform/knowledge-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LiurenChartData, LiurenFeatureSet, LiurenEvidenceItem } from '@fate-platform/schemas';
import type { TopicId } from '../topic-router.js';

/** Liuren 知识库工厂(基于 import.meta.url 定位 repo 根) */
export function createLiurenKnowledgeBase(): KnowledgeBaseImpl {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'knowledge', 'liuren');
  return new KnowledgeBaseImpl({ baseDir: root });
}

export interface LiurenEvidenceBundle {
  method: 'liuren';
  items: LiurenEvidenceItem[];
  coverage: number | null;
  warnings: string[];
}

/** Feature → 候选 rule id 列表(确定性映射;只产出 liuren.* 规则) */
function featureRuleIds(features: LiurenFeatureSet): Array<{ ref: string; ruleId: string; priority: number }> {
  const out: Array<{ ref: string; ruleId: string; priority: number }> = [];
  out.push({ ref: 'lesson_type', ruleId: 'liuren.basics.lesson-types', priority: 0 });
  out.push({ ref: 'month_general', ruleId: 'liuren.basics.month-general', priority: 0 });
  out.push({ ref: 'zhan_shi', ruleId: 'liuren.basics.zhan-shi', priority: 1 });
  out.push({ ref: 'four_lessons', ruleId: 'liuren.basics.four-lessons', priority: 0 });
  out.push({ ref: 'three_transmissions', ruleId: 'liuren.basics.three-transmissions', priority: 0 });
  out.push({ ref: 'nobleman', ruleId: 'liuren.basics.nobleman', priority: 1 });
  out.push({ ref: 'heaven_generals', ruleId: 'liuren.basics.heaven-generals', priority: 1 });
  out.push({ ref: 'plates', ruleId: 'liuren.basics.tiandi-pan', priority: 1 });
  // 课体具体规则
  const ltMap: Record<string, string> = {
    'zei-ke': 'liuren.transmissions.zei-ke', 'bi-yong': 'liuren.transmissions.bi-yong',
    'she-hai': 'liuren.transmissions.she-hai', 'yao-ke': 'liuren.transmissions.yao-ke',
    'mao-xing': 'liuren.transmissions.mao-xing', 'bie-ze': 'liuren.transmissions.bie-ze',
    'ba-zhuan': 'liuren.transmissions.ba-zhuan', 'fu-yin': 'liuren.transmissions.fu-yin',
    'fan-yin': 'liuren.transmissions.fan-yin',
  };
  if (ltMap[features.lessonType]) out.push({ ref: 'lesson_type.' + features.lessonType, ruleId: ltMap[features.lessonType], priority: 0 });
  out.push({ ref: 'gan_zhi_wuxing', ruleId: 'liuren.relations.gan-zhi-five-elements', priority: 2 });
  return out;
}

/** 检索 Evidence Bundle(§16) */
export function retrieveLiurenEvidence(
  kb: KnowledgeBase,
  chart: LiurenChartData,
  features: LiurenFeatureSet,
  opts?: { topicId?: TopicId },
): LiurenEvidenceBundle {
  const items: LiurenEvidenceItem[] = [];
  const warnings: string[] = [];
  const candidates = featureRuleIds(features).sort((a, b) => a.priority - b.priority);
  if (features.liuqin) candidates.push({ ref: 'liuqin', ruleId: 'liuren.basics.liuqin', priority: 0 });
  if (features.xunkong) candidates.push({ ref: 'xunkong', ruleId: 'liuren.basics.xunkong', priority: 0 });
  if (opts?.topicId) candidates.push({ ref: 'topic', ruleId: 'liuren.topic.' + opts.topicId, priority: 0 });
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
  const expected = 8 + 1 + 1;
  const coverage = expected > 0 ? items.length / expected : null;
  return { method: 'liuren', items, coverage, warnings };
}

/** Query-aware Evidence Retrieval(§16/WP-E) */
export interface LiurenEvidenceRetrievalQuery {
  methodId: string;
  featureIds: string[];
  query?: string;
  limit?: number;
  evidenceTypes?: string[];
}

export interface LiurenEvidenceRetrievalResult {
  items: LiurenEvidenceItem[];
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
  const MAP: Record<string, string> = {
    四课: 'four-lessons', 三传: 'three-transmissions', 初传: 'three-transmissions', 中传: 'three-transmissions', 末传: 'three-transmissions',
    发用: 'three-transmissions', 天地盘: 'tiandi-pan', 天盘: 'tiandi-pan', 地盘: 'tiandi-pan', 月将: 'month-general',
    占时: 'zhan-shi', 贵人: 'nobleman', 天将: 'heaven-generals', 课体: 'lesson-types', 九宗门: 'lesson-types',
    贼克: 'zei-ke', 比用: 'bi-yong', 涉害: 'she-hai', 遥克: 'yao-ke', 昴星: 'mao-xing', 别责: 'bie-ze', 八专: 'ba-zhuan', 伏吟: 'fu-yin', 返吟: 'fan-yin',
    五行: 'gan-zhi-five-elements', 生克: 'gan-zhi-five-elements', 干支: 'gan-zhi-five-elements',
    lesson: 'four-lessons', transmission: 'three-transmissions', general: 'month-general', nobleman: 'nobleman',
  };
  for (const [k, v] of Object.entries(MAP)) if (q.includes(k)) terms.push(v);
  return [...new Set(terms)];
}

function ruleMatches(ruleId: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const r = ruleId.toLowerCase();
  return terms.some((t) => r.includes(t));
}

/** query-aware 检索(§WP-E;methodId=liuren 强制) */
export function retrieveLiurenEvidenceByQuery(
  kb: KnowledgeBase,
  chart: LiurenChartData,
  features: LiurenFeatureSet,
  query: LiurenEvidenceRetrievalQuery,
): LiurenEvidenceRetrievalResult {
  if (query.methodId !== 'liuren') {
    throw new Error('retrieveLiurenEvidenceByQuery: methodId 必须为 liuren(§17 隔离)');
  }
  const bundle = retrieveLiurenEvidence(kb, chart, features);
  const terms = query.query ? queryTerms(query.query) : [];
  const limit = query.limit ?? 6;
  const selected: LiurenEvidenceItem[] = [];
  const matched: string[] = [];
  for (const item of bundle.items) {
    if (selected.length >= limit) break;
    if (terms.length === 0 || ruleMatches(item.ruleId, terms) || terms.some((t) => item.featureRef.includes(t))) {
      selected.push(item);
      matched.push(item.ruleId);
    }
  }
  if (selected.length === 0 && terms.length > 0) {
    for (const item of bundle.items) {
      if (item.ruleId.includes('lesson-types') || item.ruleId.includes('three-transmissions') || item.ruleId.includes('four-lessons')) {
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
