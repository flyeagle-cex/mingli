/**
 * Astrology Calculator Evidence(Stage 6-A,§49-50/§109)
 * Evidence ≠ Knowledge Interpretation(§109);只有 Calculator 事实。
 */
import type { AstrologyChartData } from '@fate-platform/schemas';
import type { EvidenceBundle, ProvenanceEntry } from '../adapter.js';
import { ASTROLOGY_ENGINE_VERSION, ASTROLOGY_CONVENTION_VERSION } from './calculator.js';

/** 构建 Evidence(每条带 rule + source;§49) */
export function buildAstrologyEvidence(chart: AstrologyChartData): EvidenceBundle {
  const entries: import('../adapter.js').EvidenceEntry[] = [];
  const sig = (lon: number) => {
    const s = chart.planets.find((p) => Math.abs(p.absoluteLongitude - lon) < 1e-9) ?? null;
    return s ? s.sign + ' ' + s.degreeWithinSign.toFixed(3) + '°' : lon.toFixed(3) + '°';
  };
  for (const p of chart.planets) {
    entries.push({
      knowledgeId: 'astrology.planet.' + p.body,
      rule: p.body + ' longitude = ' + p.absoluteLongitude.toFixed(4) + '° (sign ' + p.sign + ' ' + p.degreeWithinSign.toFixed(3) + '°) house ' + p.house + (p.retrograde ? ' R' : ''),
      source: 'ephemeris engine calculation (astronomy-engine ' + ASTROLOGY_ENGINE_VERSION + ')',
      sourceType: 'calculator',
      confidence: 'high',
      relevance: 1,
    });
  }
  entries.push({
    knowledgeId: 'astrology.angle.asc',
    rule: 'Ascendant = ' + chart.angles.ascendant.sign + ' ' + chart.angles.ascendant.degreeWithinSign.toFixed(3) + '° (longitude ' + chart.angles.ascendant.absoluteLongitude.toFixed(4) + '°)',
    source: 'semi-arc / ramc formula (convention ' + ASTROLOGY_CONVENTION_VERSION + ')',
    sourceType: 'calculator',
    confidence: 'high',
    relevance: 1,
  });
  entries.push({
    knowledgeId: 'astrology.angle.mc',
    rule: 'Midheaven = ' + chart.angles.midheaven.sign + ' ' + chart.angles.midheaven.degreeWithinSign.toFixed(3) + '° (longitude ' + chart.angles.midheaven.absoluteLongitude.toFixed(4) + '°)',
    source: 'midheaven formula (convention ' + ASTROLOGY_CONVENTION_VERSION + ')',
    sourceType: 'calculator',
    confidence: 'high',
    relevance: 1,
  });
  entries.push({
    knowledgeId: 'astrology.houses',
    rule: 'Placidus cusps 1-12: ' + chart.houses.map((h) => h.houseNumber + '=' + h.sign + ' ' + h.degreeWithinSign.toFixed(2) + '°').join(' '),
    source: 'placidus semi-arc iteration (convention ' + ASTROLOGY_CONVENTION_VERSION + ', houseSystem=placidus)',
    sourceType: 'calculator',
    confidence: 'high',
    relevance: 1,
  });
  entries.push({
    knowledgeId: 'astrology.aspects',
    rule: 'aspects: ' + (chart.aspects.length ? chart.aspects.map((a) => a.bodyA + '-' + a.bodyB + ' ' + a.type + ' orb ' + a.orb.toFixed(2) + '°').join('; ') : 'none'),
    source: 'derived from verified longitudes + frozen orb policy (convention ' + ASTROLOGY_CONVENTION_VERSION + ')',
    sourceType: 'calculator',
    confidence: 'high',
    relevance: 1,
  });
  entries.push({
    knowledgeId: 'astrology.time',
    rule: 'utcInstant=' + chart.utcInstant + ' jd=' + chart.julianDay.toFixed(5) + ' lst=' + chart.localSiderealTime.toFixed(4) + 'h',
    source: 'timezone normalization via IANA + Intl (convention ' + ASTROLOGY_CONVENTION_VERSION + ')',
    sourceType: 'calculator',
    confidence: 'high',
    relevance: 1,
  });
  return { method: 'astrology', entries };
}

/** Provenance(§51) */
export function buildAstrologyProvenance(): ProvenanceEntry[] {
  return [
    { kind: 'algorithm', id: 'astronomy-engine', version: ASTROLOGY_ENGINE_VERSION, description: 'planetary ephemeris (VSOP87/ELP2000, MIT)' },
    { kind: 'algorithm', id: 'astrology-conventions', version: ASTROLOGY_CONVENTION_VERSION, description: 'tropical/natal/geocentric/placidus/5-major-aspects' },
    { kind: 'rule', id: 'aspect-orb-policy', version: ASTROLOGY_CONVENTION_VERSION, description: 'conj 8 / opp 8 / tri 8 / squ 7 / sex 6' },
  ];
}