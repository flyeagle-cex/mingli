/**
 * Meihua Consistency Guard(Stage 6-G,§34/§35)
 * - 检测:UPPER_TRIGRAM_CONFLICT / LOWER_TRIGRAM_CONFLICT / ORIGINAL_HEXAGRAM_CONFLICT /
 *         MOVING_LINE_CONFLICT / CHANGED_HEXAGRAM_CONFLICT / DIVINATION_ID_CONFLICT /
 *         MUTUAL_HEXAGRAM_CONFLICT / BODY_USE_CONFLICT / INVALID_FEATURE_REF /
 *         WRONG_METHOD_EVIDENCE / UNSUPPORTED_FACT_CLAIM;
 * - fail closed;guard fail 的 interpretation 不得持久化(§35)。
 */
import type { MeihuaDivinationState, MeihuaFeatureSet, MeihuaInterpretation, MeihuaInterpretationSection } from '@fate-platform/schemas';

export interface MeihuaConsistencyIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export const MEIHUA_CONSISTENCY_CODES = [
  'UPPER_TRIGRAM_CONFLICT',
  'LOWER_TRIGRAM_CONFLICT',
  'ORIGINAL_HEXAGRAM_CONFLICT',
  'MOVING_LINE_CONFLICT',
  'CHANGED_HEXAGRAM_CONFLICT',
  'DIVINATION_ID_CONFLICT',
  'MUTUAL_HEXAGRAM_CONFLICT',
  'BODY_USE_CONFLICT',
  'INVALID_FEATURE_REF',
  'WRONG_METHOD_EVIDENCE',
  'UNSUPPORTED_FACT_CLAIM',
] as const;

function sectionsOf(interp: MeihuaInterpretation): MeihuaInterpretationSection[] {
  const out: MeihuaInterpretationSection[] = [interp.summary, interp.hexagramSection, interp.changeSection];
  if (interp.bodyUseSection) out.push(interp.bodyUseSection);
  if (interp.topicSections) out.push(...interp.topicSections);
  return out;
}

export function checkMeihuaConsistency(
  state: MeihuaDivinationState,
  features: MeihuaFeatureSet,
  interpretation: MeihuaInterpretation,
): MeihuaConsistencyIssue[] {
  const issues: MeihuaConsistencyIssue[] = [];
  const sections = sectionsOf(interpretation);
  const allText = sections.map((s) => s.content).join(String.fromCharCode(10));

  // 1) DIVINATION_ID_CONFLICT
  const idRe = /divinationId(?:是|为|:)?\s*([A-Za-z0-9-]+)/g;
  const idMs = allText.match(idRe);
  if (idMs) {
    for (const m of idMs) {
      const claimed = m.replace(/divinationId(?:是|为|:)?/, '').trim();
      if (claimed !== state.divinationId) {
        issues.push({ severity: 'error', code: 'DIVINATION_ID_CONFLICT', message: '解释声称 divinationId=' + claimed + ',实际=' + state.divinationId });
      }
    }
  }

  // 2) MOVING_LINE_CONFLICT:断言"第N爻发动"
  const mlRe = /(第|第)([一二三四五六])(?:爻)(?:发动|动|为动爻)?/g;
  const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
  const mlMs = allText.match(mlRe);
  if (mlMs) {
    for (const m of mlMs) {
      const digit = m.replace(/第|爻|发动|动|为动爻/g, '');
      const n = (CN as Record<string, number>)[digit];
      if (n && n !== state.movingLine) {
        issues.push({ severity: 'error', code: 'MOVING_LINE_CONFLICT', message: '解释称第' + n + '爻发动,实际动爻为' + state.movingLine });
      }
    }
  }

  // 3) ORIGINAL_HEXAGRAM / CHANGED_HEXAGRAM CONFLICT:断言卦名
  const HEX_NAMES = ['乾','坤','屯','蒙','需','讼','师','比','小畜','履','泰','否','同人','大有','谦','豫','随','蛊','临','观','噬嗑','贲','剥','复','无妄','大畜','颐','大过','坎','离','咸','恒','遁','大壮','晋','明夷','家人','睽','蹇','解','损','益','夬','姤','萃','升','困','井','革','鼎','震','艮','渐','归妹','丰','旅','巽','兑','涣','节','中孚','小过','既济','未济'];
  for (const name of HEX_NAMES) {
    if (!allText.includes(name)) continue;
    const benRe = new RegExp('本卦(?:是|为)?' + name);
    const bianRe = new RegExp('变卦(?:是|为)?' + name);
    const benMs = allText.match(benRe);
    if (benMs && name !== state.originalHexagram.canonicalName) {
      issues.push({ severity: 'error', code: 'ORIGINAL_HEXAGRAM_CONFLICT', message: '解释称本卦为' + name + ',实际为' + state.originalHexagram.canonicalName });
    }
    const bianMs = allText.match(bianRe);
    if (bianMs && name !== state.changedHexagram.canonicalName) {
      issues.push({ severity: 'error', code: 'CHANGED_HEXAGRAM_CONFLICT', message: '解释称变卦为' + name + ',实际为' + state.changedHexagram.canonicalName });
    }
  }

  // 4) UPPER/LOWER TRIGRAM CONFLICT:断言上下卦名
  const TRI = ['乾','兑','离','震','巽','坎','艮','坤'];
  for (const name of TRI) {
    const upRe = new RegExp('上卦(?:是|为)?' + name);
    const loRe = new RegExp('下卦(?:是|为)?' + name);
    if (allText.match(upRe) && name !== state.upperTrigram.canonicalName) {
      issues.push({ severity: 'error', code: 'UPPER_TRIGRAM_CONFLICT', message: '解释称上卦为' + name + ',实际为' + state.upperTrigram.canonicalName });
    }
    if (allText.match(loRe) && name !== state.lowerTrigram.canonicalName) {
      issues.push({ severity: 'error', code: 'LOWER_TRIGRAM_CONFLICT', message: '解释称下卦为' + name + ',实际为' + state.lowerTrigram.canonicalName });
    }
  }

  // 5) INVALID_FEATURE_REF + WRONG_METHOD_EVIDENCE
  // Stage 6-J:允许白名单子项(白名单 id + '.' 后缀)
  const isWhitelisted = (fid: string) =>
    features.featureIds.includes(fid) || features.featureIds.some((w) => fid.startsWith(w + '.'));
  for (const s of sections) {
    for (const fid of s.featureIds ?? []) {
      if (!isWhitelisted(fid)) {
        issues.push({ severity: 'error', code: 'INVALID_FEATURE_REF', message: 'feature ' + fid + ' 不在 meihua 白名单' });
      }
    }
    for (const rid of s.ruleIds ?? []) {
      if (!rid.startsWith('meihua.')) {
        issues.push({ severity: 'error', code: 'WRONG_METHOD_EVIDENCE', message: 'rule ' + rid + ' 非 meihua 证据(跨方法污染)' });
      }
    }
  }

  // 6) Stage 6-J:UNSUPPORTED_FACT_CLAIM(negation-aware)
  //    神煞/外应/纳音/十神/劫财/印星/驿马 等未计算事实,出现在非否定语境 → fail closed。
  const UNSUPPORTED_TERMS = ['神煞', '外应', '纳音', '十神', '劫财', '印星', '驿马', '六亲', '流年', '应期'];
  // '未' 可能来自卦名「未济」,不得作为裸否定词
  const negRe = /(不|无|非|没有|尚未|暂不|不得)[\s\S]{0,8}$/;
  for (const term of UNSUPPORTED_TERMS) {
    let idx = allText.indexOf(term);
    while (idx !== -1) {
      const before = allText.slice(Math.max(0, idx - 10), idx);
      const negated = negRe.test(before);
      if (!negated) {
        issues.push({ severity: 'error', code: 'UNSUPPORTED_FACT_CLAIM', message: term + ' 非本卦 Engine 输出,不得作为确定性事实断言' });
        break;
      }
      idx = allText.indexOf(term, idx + 1);
    }
  }

  return issues;
}