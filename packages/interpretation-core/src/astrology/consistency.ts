/**
 * Astrology Consistency Guard(Stage 6-B,§20)
 */
import type { AstrologyChartData, AstrologyFeatureSet, AstrologyInterpretation, AstrologyInterpretationSection } from '@fate-platform/schemas';

export interface ConsistencyIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

const SIGN_ZH: Record<string, string> = { aries: '白羊座', taurus: '金牛座', gemini: '双子座', cancer: '巨蟹座', leo: '狮子座', virgo: '处女座', libra: '天秤座', scorpio: '天蝎座', sagittarius: '射手座', capricorn: '摩羯座', aquarius: '水瓶座', pisces: '双鱼座' };
function ascZh(sign: string): string { return SIGN_ZH[sign] ?? sign; }

export function checkAstrologyConsistency(
  chart: AstrologyChartData,
  features: AstrologyFeatureSet,
  interpretation: AstrologyInterpretation,
): ConsistencyIssue[] {
  const issues: ConsistencyIssue[] = [];
  const arr = (x: unknown): AstrologyInterpretationSection[] => (Array.isArray(x) ? (x as AstrologyInterpretationSection[]) : []);
  const sections = [interpretation.summary, ...interpretation.identity, ...arr(interpretation.emotions), ...arr(interpretation.relationships), ...arr(interpretation.actionStyle), ...arr(interpretation.development), ...arr(interpretation.aspects)];
  const allText = sections.map((s: AstrologyInterpretationSection) => s.content).join(String.fromCharCode(10));

  for (const s of sections) {
    for (const fid of s.featureIds ?? []) {
      if (!isValidFeatureRef(fid, chart, features)) {
        issues.push({ severity: 'error', code: 'INVALID_FEATURE_REF', message: 'feature ' + fid + ' 不存在或与盘面不符' });
      }
    }
  }

  // ASC 文本断言(启发式)
  const ascText = features.ascSign;
  const pattern = /上升(?:(?:在|落于|位于|为))?\s*([\u4e00-\u9fff]{3}座)/g;
  const ascAssertions = allText.match(pattern);
  if (ascAssertions) {
    for (const m of ascAssertions) {
      const mm = m.match(/([\u4e00-\u9fff]{3}座)/);
      if (mm && mm[1] !== ascZh(ascText)) {
        issues.push({ severity: 'error', code: 'ASC_CONFLICT', message: '解释称上升' + mm[1] + ',但盘面上升为' + ascZh(ascText) });
      }
    }
  }
  return issues;
}

function isValidFeatureRef(fid: string, chart: AstrologyChartData, features: AstrologyFeatureSet): boolean {
  if (fid.startsWith('planet.')) {
    const parts = fid.split('.');
    const body = parts[1];
    const p = chart.planets.find((x) => x.body === body);
    if (!p) return false;
    return parts[2] === 'sign' || parts[2] === 'house';
  }
  if (fid.startsWith('angle.')) return fid === 'angle.asc' || fid === 'angle.mc';
  if (fid.startsWith('aspect.')) {
    const parts = fid.split('.');
    return features.majorAspects.some((a) => a.bodyA === parts[1] && a.aspectType === parts[2] && a.bodyB === parts[3]);
  }
  return false;
}