/**
 * Bazi Consistency Guard(Stage 6-D,§16)
 * - 扩展现有 Guard 而非绕过;fail closed;
 * - 检测:FOUR_PILLAR_CONFLICT / DAY_MASTER_CONFLICT / INVALID_FEATURE_REF /
 *         WRONG_METHOD_EVIDENCE / UNSUPPORTED_FACT_CLAIM。
 */
import type { BaziChartData, BaziFeatureSet, BaziInterpretation, BaziInterpretationSection } from '@fate-platform/schemas';

export interface BaziConsistencyIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export const BAZI_CONSISTENCY_CODES = [
  'FOUR_PILLAR_CONFLICT',
  'DAY_MASTER_CONFLICT',
  'INVALID_FEATURE_REF',
  'WRONG_METHOD_EVIDENCE',
  'UNSUPPORTED_FACT_CLAIM',
] as const;

function sectionsOf(interp: BaziInterpretation): BaziInterpretationSection[] {
  const out: BaziInterpretationSection[] = [interp.summary, interp.dayMasterSection, interp.elementsSection];
  if (interp.pillars) out.push(...interp.pillars);
  if (interp.tenGodsSection) out.push(interp.tenGodsSection);
  if (interp.structureSection) out.push(interp.structureSection);
  return out;
}

/** 校验 featureId 是否在确定性白名单(§10) */
function isValidFeatureRef(fid: string, features: BaziFeatureSet): boolean {
  return features.featureIds.includes(fid) || fid === 'bazi.four_pillars';
}

/** 天干中文集 */
const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

export function checkBaziConsistency(
  chart: BaziChartData,
  features: BaziFeatureSet,
  interpretation: BaziInterpretation,
): BaziConsistencyIssue[] {
  const issues: BaziConsistencyIssue[] = [];
  const sections = sectionsOf(interpretation);
  const allText = sections.map((s) => s.content).join(String.fromCharCode(10));

  // 1) INVALID_FEATURE_REF:section.featureIds 必须是白名单
  for (const s of sections) {
    for (const fid of s.featureIds ?? []) {
      if (!isValidFeatureRef(fid, features)) {
        issues.push({ severity: 'error', code: 'INVALID_FEATURE_REF', message: 'feature ' + fid + ' 不在 bazi 白名单' });
      }
    }
    // 2) WRONG_METHOD_EVIDENCE:ruleIds 必须是 bazi.*(禁止 astrology 注入)
    for (const rid of s.ruleIds ?? []) {
      if (!rid.startsWith('bazi.')) {
        issues.push({ severity: 'error', code: 'WRONG_METHOD_EVIDENCE', message: 'rule ' + rid + ' 非 bazi 证据(跨方法污染)' });
      }
    }
  }

  // 3) DAY_MASTER_CONFLICT:文本声称日主 ≠ 盘面日主
  const dm = features.dayMaster;
  const dmPattern = /日主(?:是|为|属|在|落在|为)?s*([甲乙丙丁戊己庚辛壬癸])(?:木|火|土|金|水)?/g;
  const dmAssertions = allText.match(dmPattern);
  if (dmAssertions) {
    for (const m of dmAssertions) {
      const stem = m.replace(/日主(?:是|为|属|在|落在|为)?/, '').slice(0, 1);
      if (STEMS.includes(stem) && stem !== dm.stem) {
        issues.push({ severity: 'error', code: 'DAY_MASTER_CONFLICT', message: '解释称日主为' + stem + ',盘面日主为' + dm.stem });
      }
    }
  }

  // 4) FOUR_PILLAR_CONFLICT:文本断言某柱干支 ≠ 盘面
  const fp = features.fourPillars;
  const pillarAssertions = [
    { label: '年柱', pillar: fp.year },
    { label: '月柱', pillar: fp.month },
    { label: '日柱', pillar: fp.day },
    { label: '时柱', pillar: fp.hour },
  ];
  for (const { label, pillar } of pillarAssertions) {
    const re = new RegExp(label + '(?:是|为|为|在|落在|为)?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])', 'g');
    const ms = allText.match(re);
    if (ms) {
      for (const m of ms) {
        const gz = m.slice(-2);
        if (gz !== pillar.stem + pillar.branch) {
          issues.push({ severity: 'error', code: 'FOUR_PILLAR_CONFLICT', message: '解释称' + label + '为' + gz + ',盘面' + label + '为' + pillar.stem + pillar.branch });
        }
      }
    }
  }

  // 5) UNSUPPORTED_FACT_CLAIM:文本声称盘面未提供的确定性事实(如无大运却断言大运)
  if (!features.dayun) {
    if (/大运(?:是|为|方向|顺|逆)/.test(allText) && /大运[^。]{0,6}(?:顺排|逆排|起运)/.test(allText)) {
      issues.push({ severity: 'warning', code: 'UNSUPPORTED_FACT_CLAIM', message: '盘面无大运(缺性别),解释不应断言大运具体内容' });
    }
  }
  // 无真太阳时却声称真太阳时
  if (/真太阳时/.test(allText)) {
    issues.push({ severity: 'warning', code: 'UNSUPPORTED_FACT_CLAIM', message: '本盘为钟表时间(未启用真太阳时),解释不应断言真太阳时' });
  }
  // 神煞/格局(Calculator 未计算)不得自行引入
  if (/(神煞|格局|喜用神)/.test(allText) && !/(从传统体系看|象征|通常)/.test(allText)) {
    issues.push({ severity: 'warning', code: 'UNSUPPORTED_FACT_CLAIM', message: '神煞/格局/喜用神非本盘 Calculator 输出,不得作为确定性事实断言' });
  }

  return issues;
}