/**
 * Astrology Knowledge Retrieval(Stage 6-B,Work Package E,§16)
 * 给定 Chart / Feature → Evidence Bundle。
 * 排序:exact deterministic feature match → normalized structured rule → indexed reference(§16)。
 * Missing evidence → warning / low coverage,不捏造。
 */
import type { KnowledgeBase, KnowledgeEntry } from '@fate-platform/knowledge-core';
import { KnowledgeBase as KnowledgeBaseImpl } from '@fate-platform/knowledge-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstrologyChartData, AstrologyFeatureSet, AstrologyEvidenceItem } from '@fate-platform/schemas';

export interface AstrologyEvidenceBundle {
  method: 'astrology';
  items: AstrologyEvidenceItem[];
  coverage: number | null;
  warnings: string[];
}

const PLANET_ZH: Record<string, string> = { sun: '太阳', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星' };
const SIGN_ZH: Record<string, string> = { aries: '白羊座', taurus: '金牛座', gemini: '双子座', cancer: '巨蟹座', leo: '狮子座', virgo: '处女座', libra: '天秤座', scorpio: '天蝎座', sagittarius: '射手座', capricorn: '摩羯座', aquarius: '水瓶座', pisces: '双鱼座' };
/** Astrology 知识库工厂(基于 import.meta.url 定位 repo 根,不依赖 cwd) */
export function createAstrologyKnowledgeBase(): KnowledgeBaseImpl {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'knowledge', 'astrology');
  return new KnowledgeBaseImpl({ baseDir: root });
}

/** 特征 → 候选 rule id 列表(确定性映射) */
function featureRuleIds(features: AstrologyFeatureSet): Array<{ ref: string; ruleId: string; priority: number }> {
  const out: Array<{ ref: string; ruleId: string; priority: number }> = [];
  // planet-sign(feature 高优先)
  for (const [body, sign] of Object.entries(features.planetSigns)) {
    out.push({ ref: body + '.' + sign, ruleId: 'astrology.signs.' + sign, priority: 0 });
    out.push({ ref: body + '.sign', ruleId: 'astrology.planets.' + body, priority: 1 });
  }
  // planet-house
  for (const [body, house] of Object.entries(features.planetHouses)) {
    out.push({ ref: body + '.house.' + house, ruleId: 'astrology.houses.' + house, priority: 1 });
  }
  // angles
  out.push({ ref: 'asc', ruleId: 'astrology.angles.asc', priority: 0 });
  out.push({ ref: 'mc', ruleId: 'astrology.angles.mc', priority: 0 });
  // aspects
  for (const a of features.majorAspects) {
    out.push({ ref: a.bodyA + '.' + a.aspectType + '.' + a.bodyB, ruleId: 'astrology.aspects.' + a.aspectType, priority: 0 });
  }
  // synthesis
  out.push({ ref: 'big-three', ruleId: 'astrology.synthesis.big-three', priority: 2 });
  out.push({ ref: 'elements', ruleId: 'astrology.synthesis.elements-modalities', priority: 2 });
  return out;
}

/** 检索 Evidence Bundle(§16) */
export function retrieveAstrologyEvidence(
  kb: KnowledgeBase,
  chart: AstrologyChartData,
  features: AstrologyFeatureSet,
): AstrologyEvidenceBundle {
  const items: AstrologyEvidenceItem[] = [];
  const warnings: string[] = [];
  const candidates = featureRuleIds(features).sort((a, b) => a.priority - b.priority);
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
  const expected = 10 + 10 + 2 + features.majorAspects.length + 2;
  const coverage = items.length / expected;
  return { method: 'astrology', items, coverage, warnings };
}

export { PLANET_ZH, SIGN_ZH };

/**
 * Query-aware Evidence Retrieval(Stage 6-C,WP-C)
 * - 基于 query 关键词选择相关 evidence(feature 优先);
 * - 默认不再注入整套 bundle;
 * - coverage 定义 = 命中的可检索规则数 / 该 query 相关特征总数(不是准确率,§WP-C)。
 */
export interface EvidenceRetrievalQuery {
  methodId: string;
  featureIds: string[];
  query?: string;
  limit?: number;
  evidenceTypes?: string[];
}

export interface EvidenceRetrievalResult {
  items: AstrologyEvidenceItem[];
  coverage: number | null;
  warnings: string[];
  retrievalMetadata: {
    queryTerms: string[];
    matchedRuleIds: string[];
    requestedLimit: number;
    totalRelevantFeatures: number;
  };
}

/** query → 相关关键词(中英;§WP-C) */
function queryTerms(query: string): string[] {
  const q = query.toLowerCase();
  const terms: string[] = [];
  const PLANET_MAP: Record<string, string> = { sun: 'sun', moon: 'moon', mercury: 'mercury', venus: 'venus', mars: 'mars', jupiter: 'jupiter', saturn: 'saturn', uranus: 'uranus', neptune: 'neptune', pluto: 'pluto', 太阳: 'sun', 月亮: 'moon', 水星: 'mercury', 金星: 'venus', 火星: 'mars', 木星: 'jupiter', 土星: 'saturn', 天王星: 'uranus', 海王星: 'neptune', 冥王星: 'pluto' };
  const SIGN_MAP: Record<string, string> = { 白羊座: 'aries', 金牛座: 'taurus', 双子座: 'gemini', 巨蟹座: 'cancer', 狮子座: 'leo', 处女座: 'virgo', 天秤座: 'libra', 天蝎座: 'scorpio', 射手座: 'sagittarius', 摩羯座: 'capricorn', 水瓶座: 'aquarius', 双鱼座: 'pisces', 上升: 'asc', 天顶: 'mc', 宫: 'house', 相位: 'aspect', 合相: 'conjunction', 对分: 'opposition', 三分: 'trine', 四分: 'square', 六分: 'sextile' };
  for (const [k, v] of Object.entries(PLANET_MAP)) if (q.includes(k)) terms.push(v);
  for (const [k, v] of Object.entries(SIGN_MAP)) if (q.includes(k)) terms.push(v);
  return [...new Set(terms)];
}

/** ruleId 是否与 query 相关 */
function ruleMatches(ruleId: string, terms: string[]): boolean {
  if (terms.length === 0) return true; // 无明确关键词 → 保守返回基础集
  const r = ruleId.toLowerCase();
  return terms.some((t) => r.includes(t));
}

/** query-aware 检索(§WP-C) */
export function retrieveAstrologyEvidenceByQuery(
  kb: KnowledgeBase,
  chart: AstrologyChartData,
  features: AstrologyFeatureSet,
  query: EvidenceRetrievalQuery,
): EvidenceRetrievalResult {
  const bundle = retrieveAstrologyEvidence(kb, chart, features);
  const terms = query.query ? queryTerms(query.query) : [];
  const limit = query.limit ?? 8;
  // feature 优先:先匹配 featureRef 中的 body/sign/type
  const selected: AstrologyEvidenceItem[] = [];
  const matched: string[] = [];
  for (const item of bundle.items) {
    if (selected.length >= limit) break;
    if (terms.length === 0 || ruleMatches(item.ruleId, terms) || terms.some((t) => item.featureRef.includes(t))) {
      selected.push(item);
      matched.push(item.ruleId);
    }
  }
  // 保守:无匹配时给基础规则(角度/核心三要素)而非空
  if (selected.length === 0 && terms.length > 0) {
    for (const item of bundle.items) {
      if (item.ruleId.startsWith('astrology.angles') || item.ruleId.includes('big-three')) { selected.push(item); matched.push(item.ruleId); if (selected.length >= 3) break; }
    }
    if (selected.length === 0) { selected.push(bundle.items[0]); matched.push(bundle.items[0].ruleId); }
  }
  // coverage = 命中的可检索规则 / 相关特征总数(数学定义,非准确率)
  const totalRelevant = terms.length > 0 ? bundle.items.length : bundle.items.length;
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
