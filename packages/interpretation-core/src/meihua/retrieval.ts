/**
 * Meihua Knowledge Retrieval(Stage 6-G,§29)
 * - query-aware:按 query 关键词选择相关 evidence(feature 优先);
 * - coverage = 命中规则数/相关特征总数;
 * - methodId=meihua → 只检索 meihua 知识(§30 五 Method 隔离);
 * - Knowledge 缺失 → warning,不捏造;Knowledge 不能起卦(§26)。
 */
import type { KnowledgeBase, KnowledgeEntry } from '@fate-platform/knowledge-core';
import { KnowledgeBase as KnowledgeBaseImpl } from '@fate-platform/knowledge-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MeihuaDivinationState, MeihuaFeatureSet, MeihuaEvidenceItem } from '@fate-platform/schemas';
import type { TopicId } from '../topic-router.js';

export function createMeihuaKnowledgeBase(): KnowledgeBaseImpl {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'knowledge', 'meihua');
  return new KnowledgeBaseImpl({ baseDir: root });
}

export interface MeihuaEvidenceBundle {
  method: 'meihua';
  items: MeihuaEvidenceItem[];
  coverage: number | null;
  warnings: string[];
}

function featureRuleIds(state: MeihuaDivinationState, features: MeihuaFeatureSet): Array<{ ref: string; ruleId: string; priority: number }> {
  const out: Array<{ ref: string; ruleId: string; priority: number }> = [];
  out.push({ ref: 'upper_trigram', ruleId: 'meihua.trigram.' + features.upperTrigramId, priority: 0 });
  out.push({ ref: 'lower_trigram', ruleId: 'meihua.trigram.' + features.lowerTrigramId, priority: 0 });
  out.push({ ref: 'body_trigram', ruleId: 'meihua.trigram.' + features.bodyTrigramId, priority: 0 });
  out.push({ ref: 'use_trigram', ruleId: 'meihua.trigram.' + features.useTrigramId, priority: 0 });
  out.push({ ref: 'ben_gua', ruleId: 'meihua.concept.ben-gua', priority: 0 });
  out.push({ ref: 'bian_gua', ruleId: 'meihua.concept.bian-gua', priority: 0 });
  out.push({ ref: 'moving_line', ruleId: 'meihua.concept.dong-yao', priority: 0 });
  out.push({ ref: 'hu_gua', ruleId: 'meihua.concept.hu-gua', priority: 1 });
  out.push({ ref: 'ti_yong', ruleId: 'meihua.concept.ti-yong', priority: 0 });
  out.push({ ref: 'element_relation', ruleId: 'meihua.concept.wuxing-shengke', priority: 1 });
  out.push({ ref: 'mode', ruleId: 'meihua.concept.' + (features.modeId === 'number' ? 'number-mode' : 'time-mode'), priority: 2 });
  out.push({ ref: 'reading', ruleId: 'meihua.rule.hexagram-reading', priority: 0 });
  out.push({ ref: 'safety', ruleId: 'meihua.concept.interpretation-safety', priority: 0 });
  void state;
  return out;
}

export function retrieveMeihuaEvidence(
  kb: KnowledgeBase,
  state: MeihuaDivinationState,
  features: MeihuaFeatureSet,
  opts?: { topicId?: TopicId },
): MeihuaEvidenceBundle {
  const items: MeihuaEvidenceItem[] = [];
  const warnings: string[] = [];
  const candidates = featureRuleIds(state, features).sort((a, b) => a.priority - b.priority);
  if (opts?.topicId) candidates.push({ ref: 'topic', ruleId: 'meihua.topic.' + opts.topicId, priority: 0 });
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
  const expected = 12;
  const coverage = expected > 0 ? items.length / expected : null;
  return { method: 'meihua', items, coverage, warnings };
}

export interface MeihuaEvidenceRetrievalQuery {
  methodId: string;
  featureIds: string[];
  query?: string;
  limit?: number;
  evidenceTypes?: string[];
}

export interface MeihuaEvidenceRetrievalResult {
  items: MeihuaEvidenceItem[];
  coverage: number | null;
  warnings: string[];
  retrievalMetadata: {
    queryTerms: string[];
    matchedRuleIds: string[];
    requestedLimit: number;
    totalRelevantFeatures: number;
  };
}

function queryTerms(query: string): string[] {
  const q = query.toLowerCase();
  const terms: string[] = [];
  const MAP: Record<string, string> = {
    本卦: 'ben-gua', 变卦: 'bian-gua', 动爻: 'dong-yao', 互卦: 'hu-gua', 体用: 'ti-yong',
    体卦: 'ti-yong', 用卦: 'ti-yong', 五行: 'wuxing-shengke', 生克: 'wuxing-shengke',
    起卦: 'mod-rule', 数字: 'number-mode', 时间: 'time-mode', 上卦: 'trigram', 下卦: 'trigram',
    乾: 'qian', 兑: 'dui', 离: 'li', 震: 'zhen', 巽: 'xun', 坎: 'kan', 艮: 'gen', 坤: 'kun',
    hexagram: 'ben-gua', moving: 'dong-yao', changed: 'bian-gua', body: 'ti-yong',
  };
  for (const [k, v] of Object.entries(MAP)) if (q.includes(k)) terms.push(v);
  return [...new Set(terms)];
}

function ruleMatches(ruleId: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const r = ruleId.toLowerCase();
  return terms.some((t) => r.includes(t));
}

export function retrieveMeihuaEvidenceByQuery(
  kb: KnowledgeBase,
  state: MeihuaDivinationState,
  features: MeihuaFeatureSet,
  query: MeihuaEvidenceRetrievalQuery,
): MeihuaEvidenceRetrievalResult {
  if (query.methodId !== 'meihua') {
    throw new Error('retrieveMeihuaEvidenceByQuery: methodId 必须为 meihua(§30 隔离)');
  }
  const bundle = retrieveMeihuaEvidence(kb, state, features);
  const terms = query.query ? queryTerms(query.query) : [];
  const limit = query.limit ?? 6;
  const selected: MeihuaEvidenceItem[] = [];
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
      if (item.ruleId.includes('ben-gua') || item.ruleId.includes('hexagram-reading') || item.ruleId.includes('dong-yao')) {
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