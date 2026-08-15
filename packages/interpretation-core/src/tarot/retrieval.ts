/**
 * Tarot Knowledge Retrieval(Stage 6-F,§20)
 * - query-aware:按 query 关键词选择相关 evidence(feature 优先);
 * - coverage = 命中规则数/相关特征总数(检索覆盖度,非准确率);
 * - methodId=tarot → 只检索 tarot 知识(§21 四 Method 隔离);
 * - Knowledge 缺失 → warning,不捏造。
 */
import type { KnowledgeBase, KnowledgeEntry } from '@fate-platform/knowledge-core';
import { KnowledgeBase as KnowledgeBaseImpl } from '@fate-platform/knowledge-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TarotDrawState, TarotFeatureSet, TarotEvidenceItem } from '@fate-platform/schemas';
import { getTarotCard } from '@fate-platform/method-core';

/** Tarot 知识库工厂(基于 import.meta.url 定位 repo 根) */
export function createTarotKnowledgeBase(): KnowledgeBaseImpl {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'knowledge', 'tarot');
  return new KnowledgeBaseImpl({ baseDir: root });
}

export interface TarotEvidenceBundle {
  method: 'tarot';
  items: TarotEvidenceItem[];
  coverage: number | null;
  warnings: string[];
}

/** Feature/Draw → 候选 rule id 列表(确定性映射;只产出 tarot.* 规则) */
function featureRuleIds(draw: TarotDrawState, features: TarotFeatureSet): Array<{ ref: string; ruleId: string; priority: number }> {
  const out: Array<{ ref: string; ruleId: string; priority: number }> = [];
  out.push({ ref: 'draw', ruleId: 'tarot.rules.draw-integrity', priority: 0 });
  out.push({ ref: 'orientation', ruleId: 'tarot.rules.orientation', priority: 0 });
  out.push({ ref: 'safety', ruleId: 'tarot.rules.interpretation-safety', priority: 0 });
  for (const pc of features.positionCards) {
    const card = getTarotCard(pc.cardId);
    if (!card) continue;
    if (card.arcana === 'major') {
      out.push({ ref: 'position.' + pc.positionId + '.card', ruleId: 'tarot.major.' + card.cardId.replace('major.', ''), priority: 0 });
    } else {
      out.push({ ref: 'position.' + pc.positionId + '.card', ruleId: 'tarot.minor.' + card.cardId.replace('minor.', ''), priority: 0 });
      if (card.suit) out.push({ ref: 'position.' + pc.positionId + '.suit', ruleId: 'tarot.suit.' + card.suit, priority: 1 });
    }
    out.push({ ref: 'position.' + pc.positionId, ruleId: 'tarot.position.' + pc.positionId, priority: 1 });
  }
  return out;
}

/** 检索 Evidence Bundle(§20) */
export function retrieveTarotEvidence(
  kb: KnowledgeBase,
  draw: TarotDrawState,
  features: TarotFeatureSet,
): TarotEvidenceBundle {
  const items: TarotEvidenceItem[] = [];
  const warnings: string[] = [];
  const candidates = featureRuleIds(draw, features).sort((a, b) => a.priority - b.priority);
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
  const expected = 3 + features.positionCards.length * 2;
  const coverage = expected > 0 ? items.length / expected : null;
  return { method: 'tarot', items, coverage, warnings };
}

/** Query-aware Evidence Retrieval(§20) */
export interface TarotEvidenceRetrievalQuery {
  methodId: string;
  featureIds: string[];
  query?: string;
  limit?: number;
  evidenceTypes?: string[];
}

export interface TarotEvidenceRetrievalResult {
  items: TarotEvidenceItem[];
  coverage: number | null;
  warnings: string[];
  retrievalMetadata: {
    queryTerms: string[];
    matchedRuleIds: string[];
    requestedLimit: number;
    totalRelevantFeatures: number;
  };
}

/** query → 相关关键词(中英;§20) */
function queryTerms(query: string): string[] {
  const q = query.toLowerCase();
  const terms: string[] = [];
  const MAP: Record<string, string> = {
    牌: 'tarot.', 塔罗: 'tarot.', 正位: 'orientation', 逆位: 'orientation', 位置: 'position', 牌阵: 'position',
    past: 'position.past', present: 'position.present', future: 'position.future',
    过去: 'position.past', 现在: 'position.present', 未来: 'position.future',
    wands: 'wands', cups: 'cups', swords: 'swords', pentacles: 'pentacles',
    权杖: 'wands', 圣杯: 'cups', 宝剑: 'swords', 星币: 'pentacles',
    fool: 'the_fool', lovers: 'the_lovers', sun: 'the_sun', tower: 'the_tower', star: 'the_star', moon: 'the_moon',
  };
  for (const [k, v] of Object.entries(MAP)) if (q.includes(k)) terms.push(v);
  return [...new Set(terms)];
}

function ruleMatches(ruleId: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const r = ruleId.toLowerCase();
  return terms.some((t) => r.includes(t));
}

/** query-aware 检索(§20;methodId=tarot 强制) */
export function retrieveTarotEvidenceByQuery(
  kb: KnowledgeBase,
  draw: TarotDrawState,
  features: TarotFeatureSet,
  query: TarotEvidenceRetrievalQuery,
): TarotEvidenceRetrievalResult {
  if (query.methodId !== 'tarot') {
    throw new Error('retrieveTarotEvidenceByQuery: methodId 必须为 tarot(§21 隔离)');
  }
  const bundle = retrieveTarotEvidence(kb, draw, features);
  const terms = query.query ? queryTerms(query.query) : [];
  const limit = query.limit ?? 6;
  const selected: TarotEvidenceItem[] = [];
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
      if (item.ruleId.includes('rules.draw-integrity') || item.ruleId.includes('position')) {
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