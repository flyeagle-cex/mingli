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