/**
 * Bazi Consistency Guard(Stage 6-D,§16)
 * - 扩展现有 Guard 而非绕过;fail closed;
 * - 检测:FOUR_PILLAR_CONFLICT / DAY_MASTER_CONFLICT / INVALID_FEATURE_REF /
 *         WRONG_METHOD_EVIDENCE / UNSUPPORTED_FACT_CLAIM。
 */
import type { BaziChartData, BaziFeatureSet, BaziInterpretation, BaziInterpretationSection } from '@fate-platform/schemas';
import { STEM_ELEMENT, BRANCH_ELEMENT } from '@fate-platform/method-core';
import { relationOfFiveElements } from '@fate-platform/method-core';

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
  'TEN_GOD_CONFLICT',
  'ELEMENT_RELATION_CONFLICT',
] as const;

function sectionsOf(interp: BaziInterpretation): BaziInterpretationSection[] {
  const out: BaziInterpretationSection[] = [interp.summary, interp.dayMasterSection, interp.elementsSection];
  if (interp.pillars) out.push(...interp.pillars);
  if (interp.tenGodsSection) out.push(interp.tenGodsSection);
  if (interp.structureSection) out.push(interp.structureSection);
  if (interp.topicSections) out.push(...interp.topicSections);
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

  // 4.5) Stage 6-K,§14/§57:TEN_GOD_CONFLICT —— 十神只能照抄 deterministic tenGods
  const TEN_GODS = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];
  const stemTenGod: Record<string, string> = {
    [fp.year.stem]: features.tenGods.year,
    [fp.month.stem]: features.tenGods.month,
    [fp.day.stem]: '比肩',
    [fp.hour.stem]: features.tenGods.hour,
  };
  const tgRe = new RegExp('([甲乙丙丁戊己庚辛壬癸])(?:为|是)(?:日主之|日主的|日主)?(' + TEN_GODS.join('|') + ')', 'g');
  const tgMs = allText.match(tgRe);
  if (tgMs) {
    for (const m of tgMs) {
      const mm = new RegExp('([甲乙丙丁戊己庚辛壬癸])(?:为|是)(?:日主之|日主的|日主)?(' + TEN_GODS.join('|') + ')').exec(m);
      if (!mm) continue;
      const expected = stemTenGod[mm[1]];
      if (expected && mm[2] !== expected) {
        issues.push({ severity: 'error', code: 'TEN_GOD_CONFLICT', message: '解释称' + mm[1] + '为' + mm[2] + ',deterministic 为' + expected });
      }
    }
  }

  // 4.6) Stage 6-K,§15/§57:ELEMENT_RELATION_CONFLICT —— 干支对生克表述必须与冻结五行表一致
  const TOKEN = '[子丑寅卯辰巳午未申酉戌亥甲乙丙丁戊己庚辛壬癸]';
  const ELEM_WORD = '[水火木金土]';
  const elemOf = (t: string): string => {
    if (BRANCH_ELEMENT[t as keyof typeof BRANCH_ELEMENT]) return BRANCH_ELEMENT[t as keyof typeof BRANCH_ELEMENT];
    if (STEM_ELEMENT[t as keyof typeof STEM_ELEMENT]) return STEM_ELEMENT[t as keyof typeof STEM_ELEMENT];
    return '';
  };
  const relRe = new RegExp('(' + TOKEN + ')(' + ELEM_WORD + ')?(生|克)(' + TOKEN + ')(' + ELEM_WORD + ')?', 'g');
  const relMs = allText.match(relRe);
  if (relMs) {
    const elemZh: Record<string, string> = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
    for (const m of relMs) {
      const mm = new RegExp('(' + TOKEN + ')(' + ELEM_WORD + ')?(生|克)(' + TOKEN + ')(' + ELEM_WORD + ')?').exec(m);
      if (!mm) continue;
      const aElem = elemOf(mm[1]);
      const bElem = elemOf(mm[4]);
      if (!aElem || !bElem) continue;
      const actual = relationOfFiveElements(aElem as never, bElem as never);
      const claimed = mm[3] === '生' ? 'GENERATES' : 'CONTROLS';
      if (actual !== claimed) {
        const actualZh = actual === 'GENERATES' ? '生' : actual === 'CONTROLS' ? '克' : actual === 'GENERATED_BY' ? '被生' : actual === 'CONTROLLED_BY' ? '被克' : '无直接生克';
        issues.push({ severity: 'error', code: 'ELEMENT_RELATION_CONFLICT', message: '解释称' + mm[1] + mm[3] + mm[4] + ',deterministic 关系为' + mm[1] + actualZh + mm[4] });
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
  // Stage 6-K,§17/§57/§92:格局/喜用神/强弱 未实现 deterministic convention → fail closed(negation-aware)
  const UNSUPPORTED_TERMS = ['格局', '喜用神', '用神', '忌神', '身强', '身弱', '从格', '神煞', '流年', '应期', '驿马'];
  const negRe = /(不|无|非|没有|尚未|暂不|不得)[\s\S]{0,8}$/;
  for (const term of UNSUPPORTED_TERMS) {
    let idx = allText.indexOf(term);
    while (idx !== -1) {
      // "自身强/本身强" 等词内子串不算命理断言
      if (idx > 0 && (allText[idx - 1] === '自' || allText[idx - 1] === '本')) {
        idx = allText.indexOf(term, idx + 1);
        continue;
      }
      const before = allText.slice(Math.max(0, idx - 10), idx);
      if (!negRe.test(before)) {
        issues.push({ severity: 'error', code: 'UNSUPPORTED_FACT_CLAIM', message: term + ' 非本盘 Calculator 输出且未冻结口径,不得作为确定性事实断言(§17)' });
        break;
      }
      idx = allText.indexOf(term, idx + 1);
    }
  }

  return issues;
}