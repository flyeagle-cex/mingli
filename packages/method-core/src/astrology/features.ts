/**
 * Astrology Feature Extractor(Stage 6-B,Work Package C,§12)
 * 把 Calculator 纯事实 → 确定性 Feature Layer(非 LLM)。
 * same chart → same features;pure/deterministic/unit-testable。
 */
import type { AstrologyChartData, AstrologyFeatureSet, AstrologyAspectRecord, AstroBody, ZodiacSign, VerificationStatus } from '@fate-platform/schemas';

const ELEMENT_OF: Record<ZodiacSign, 'fire' | 'earth' | 'air' | 'water'> = {
  aries: 'fire', taurus: 'earth', gemini: 'air', cancer: 'water',
  leo: 'fire', virgo: 'earth', libra: 'air', scorpio: 'water',
  sagittarius: 'fire', capricorn: 'earth', aquarius: 'air', pisces: 'water',
};
const MODALITY_OF: Record<ZodiacSign, 'cardinal' | 'fixed' | 'mutable'> = {
  aries: 'cardinal', taurus: 'fixed', gemini: 'mutable', cancer: 'cardinal',
  leo: 'fixed', virgo: 'mutable', libra: 'cardinal', scorpio: 'fixed',
  sagittarius: 'mutable', capricorn: 'cardinal', aquarius: 'fixed', pisces: 'mutable',
};

/** 已知 verification 状态(§4;Pluto/retrograde 诚实 IMPLEMENTED) */
const PLANET_VERIFIED: Record<AstroBody, VerificationStatus> = {
  sun: 'VERIFIED', moon: 'VERIFIED', mercury: 'VERIFIED', venus: 'VERIFIED', mars: 'VERIFIED',
  jupiter: 'VERIFIED', saturn: 'VERIFIED', uranus: 'VERIFIED', neptune: 'VERIFIED',
  pluto: 'IMPLEMENTED', // 独立源缺失(§4)
};

/** 角宫:1/4/7/10(angular planets 规则,§12) */
function isAngular(h: number): boolean { return h === 1 || h === 4 || h === 7 || h === 10; }

/** 提取 Feature(§12) */
export function extractAstrologyFeatures(chart: AstrologyChartData): AstrologyFeatureSet {
  const planets = chart.planets;
  const get = (b: AstroBody) => planets.find((p) => p.body === b)!;
  const planetSigns = {} as Record<AstroBody, ZodiacSign>;
  const planetHouses = {} as Record<AstroBody, number>;
  for (const p of planets) { planetSigns[p.body] = p.sign; planetHouses[p.body] = p.house; }

  // hemisphere distribution(§12;按 longitude 90-270 = east? 用 ASC 相对)
  // 简单规则:ASC 起逆时针 0-180 = east(地平线上半),180-360 = west;1-6 宫 = below horizon(north/south 依纬度)
  const east = planets.filter((p) => { const d = (p.absoluteLongitude - chart.angles.ascendant.absoluteLongitude + 360) % 360; return d >= 0 && d < 180; }).length;
  const west = planets.length - east;
  const north = planets.filter((p) => p.house >= 1 && p.house <= 6).length;
  const south = planets.length - north;

  // element/modality balance(§12)
  const elementBalance = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalityBalance = { cardinal: 0, fixed: 0, mutable: 0 };
  for (const p of planets) {
    elementBalance[ELEMENT_OF[p.sign]]++;
    modalityBalance[MODALITY_OF[p.sign]]++;
  }

  // stellium candidate:≥3 bodies in same sign(§12,规则明确可测)
  const bySign: Record<string, AstroBody[]> = {};
  for (const p of planets) {
    (bySign[p.sign] = bySign[p.sign] || []).push(p.body);
  }
  const stellium = Object.entries(bySign).find(([, bodies]) => bodies.length >= 3);
  const stelliumCandidate = stellium ? { sign: stellium[0] as ZodiacSign, bodies: stellium[1] } : undefined;

  // major aspects(verificationStatus = VERIFIED_DERIVED,§11)
  const majorAspects: AstrologyAspectRecord[] = chart.aspects.map((a) => ({
    bodyA: a.bodyA, bodyB: a.bodyB, aspectType: a.type, orb: a.orb,
    exactAngle: a.exactAngle, actualSeparation: a.actualSeparation,
    verificationStatus: 'VERIFIED_DERIVED',
  }));

  return {
    sunSign: get('sun').sign,
    moonSign: get('moon').sign,
    ascSign: chart.angles.ascendant.sign,
    mcSign: chart.angles.midheaven.sign,
    planetSigns,
    planetHouses,
    majorAspects,
    angularPlanets: planets.filter((p) => isAngular(p.house)).map((p) => p.body),
    hemisphere: { east, west, north, south },
    elementBalance,
    modalityBalance,
    stelliumCandidate,
  };
}

/** Planet record(含 verification;§11) */
export function planetRecords(chart: AstrologyChartData) {
  return chart.planets.map((p) => ({
    id: p.body, body: p.body, longitude: p.absoluteLongitude,
    sign: p.sign, signDegree: p.degreeWithinSign, house: p.house,
    retrograde: p.retrograde, latitude: p.latitude, speed: p.speedLongitude,
    verificationStatus: PLANET_VERIFIED[p.body],
  }));
}

/** Angle records(§11) */
export function angleRecords(chart: AstrologyChartData) {
  return [
    { key: 'asc' as const, longitude: chart.angles.ascendant.absoluteLongitude, sign: chart.angles.ascendant.sign, signDegree: chart.angles.ascendant.degreeWithinSign, verificationStatus: 'VERIFIED' as VerificationStatus },
    { key: 'mc' as const, longitude: chart.angles.midheaven.absoluteLongitude, sign: chart.angles.midheaven.sign, signDegree: chart.angles.midheaven.degreeWithinSign, verificationStatus: 'VERIFIED' as VerificationStatus },
  ];
}

/** House records(§11) */
export function houseRecords(chart: AstrologyChartData) {
  return chart.houses.map((h) => ({
    houseNumber: h.houseNumber, cuspLongitude: h.absoluteLongitude,
    sign: h.sign, signDegree: h.degreeWithinSign,
    verificationStatus: 'VERIFIED' as VerificationStatus,
  }));
}
