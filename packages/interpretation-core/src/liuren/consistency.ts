/**
 * Liuren Consistency Guard(Stage 6-E,§21/§22)
 * - 扩展现有 Guard 而非绕过;fail closed;
 * - 检测:FOUR_LESSONS_CONFLICT / THREE_TRANSMISSIONS_CONFLICT / INITIAL_TRANSMISSION_CONFLICT /
 *         LESSON_TYPE_CONFLICT / INVALID_FEATURE_REF / WRONG_METHOD_EVIDENCE / UNSUPPORTED_FACT_CLAIM;
 * - 依 Calculator 能力增加:MONTH_GENERAL_CONFLICT / NOBLEMAN_CONFLICT。
 */
import type { LiurenChartData, LiurenFeatureSet, LiurenInterpretation, LiurenInterpretationSection, LiurenBranch } from '@fate-platform/schemas';
import { BRANCH_ELEMENT, STEM_ELEMENT } from '@fate-platform/method-core';
import { relationOfFiveElements } from '@fate-platform/method-core';

export interface LiurenConsistencyIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export const LIUREN_CONSISTENCY_CODES = [
  'FOUR_LESSONS_CONFLICT',
  'THREE_TRANSMISSIONS_CONFLICT',
  'INITIAL_TRANSMISSION_CONFLICT',
  'LESSON_TYPE_CONFLICT',
  'MONTH_GENERAL_CONFLICT',
  'NOBLEMAN_CONFLICT',
  'INVALID_FEATURE_REF',
  'WRONG_METHOD_EVIDENCE',
  'UNSUPPORTED_FACT_CLAIM',
  'ELEMENT_RELATION_CONFLICT',
  'LIUQIN_CONFLICT',
  'TRANSMISSION_GENERAL_CONFLICT',
] as const;

const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

function sectionsOf(interp: LiurenInterpretation): LiurenInterpretationSection[] {
  const out: LiurenInterpretationSection[] = [interp.summary, interp.transmissionsSection];
  if (interp.structure) out.push(...interp.structure);
  if (interp.generalsSection) out.push(interp.generalsSection);
  if (interp.topicSections) out.push(...interp.topicSections);
  return out;
}

export function checkLiurenConsistency(
  chart: LiurenChartData,
  features: LiurenFeatureSet,
  interpretation: LiurenInterpretation,
): LiurenConsistencyIssue[] {
  const issues: LiurenConsistencyIssue[] = [];
  const sections = sectionsOf(interpretation);
  const allText = sections.map((s) => s.content).join(String.fromCharCode(10));

  // 1) INVALID_FEATURE_REF + WRONG_METHOD_EVIDENCE
  // Stage 6-J:允许白名单子项(白名单 id + '.' 后缀,如 liuren.lesson_type.zei-ke)
  // Stage 6-J:模型对白名单 id 有多种变体写法(缩写/加子后缀);
  // 接受:精确 / 白名单子项 / 分段子序列(liuren.transmissions ⊑ liuren.three_transmissions)
  const seg = (s: string) => s.split(/[._]/).filter(Boolean);
  const isSubsequence = (a: string[], b: string[]) => {
    let j = 0;
    for (const x of a) { while (j < b.length && b[j] !== x) j++; if (j >= b.length) return false; j++; }
    return true;
  };
  const isWhitelisted = (fid: string) => {
    if (features.featureIds.includes(fid)) return true;
    const fs = seg(fid);
    for (const w of features.featureIds) {
      if (fid.startsWith(w + '.')) return true;
      if (isSubsequence(fs, seg(w))) return true;
    }
    return false;
  };
  for (const s of sections) {
    for (const fid of s.featureIds ?? []) {
      if (!isWhitelisted(fid)) {
        issues.push({ severity: 'error', code: 'INVALID_FEATURE_REF', message: 'feature ' + fid + ' 不在 liuren 白名单' });
      }
    }
    for (const rid of s.ruleIds ?? []) {
      if (!rid.startsWith('liuren.')) {
        issues.push({ severity: 'error', code: 'WRONG_METHOD_EVIDENCE', message: 'rule ' + rid + ' 非 liuren 证据(跨方法污染)' });
      }
    }
  }

  // 2) THREE_TRANSMISSIONS_CONFLICT:断言某传 ≠ 盘面
  const tt = features.threeTransmissions;
  const ttMap: Record<string, LiurenBranch> = { 初传: tt.initial, 中传: tt.middle, 末传: tt.final };
  for (const [label, expect] of Object.entries(ttMap)) {
    const re = new RegExp(label + '(?:是|为|在|落在)?\s*([子丑寅卯辰巳午未申酉戌亥])', 'g');
    const ms = allText.match(re);
    if (ms) {
      for (const m of ms) {
        const b = m.replace(label, '').slice(-1);
        if (BRANCHES.includes(b) && b !== expect) {
          issues.push({ severity: 'error', code: 'THREE_TRANSMISSIONS_CONFLICT', message: '解释称' + label + '为' + b + ',盘面' + label + '为' + expect });
        }
      }
    }
  }
  // INITIAL_TRANSMISSION_CONFLICT(发用)
  const faRe = /发用(?:是|为|在)?s*([子丑寅卯辰巳午未申酉戌亥])/g;
  const faMs = allText.match(faRe);
  if (faMs) {
    for (const m of faMs) {
      const b = m.replace('发用', '').slice(-1);
      if (BRANCHES.includes(b) && b !== features.faYong) {
        issues.push({ severity: 'error', code: 'INITIAL_TRANSMISSION_CONFLICT', message: '解释称发用为' + b + ',盘面发用为' + features.faYong });
      }
    }
  }

  // 3) FOUR_LESSONS_CONFLICT:断言某课上神 ≠ 盘面(支持 "第N课X加Y" 与 "第N课上神为X" 两种格式)
  const lessonNames = ['第一课', '第二课', '第三课', '第四课'];
  for (let i = 0; i < features.fourLessons.length && i < lessonNames.length; i++) {
    const label = lessonNames[i];
    const expectUpper = features.fourLessons[i];
    // Stage 6-J:模型四课写法多变(X加Y / X/Y / X上见Y / X之上神Y / 上神为X …);
    // 窗口法:取 label 后短窗口内出现的地支集合,预期上神必须在其中,否则判冲突。
    const winRe = new RegExp(label + '([^,。;、]{0,30})', 'g');
    const winMs = allText.match(winRe);
    if (winMs) {
      for (const m of winMs) {
        const win = m.replace(label, '');
        const bs: string[] = [];
        for (const ch of win) if (BRANCHES.includes(ch)) bs.push(ch);
        if (bs.length === 0) continue;
        if (!bs.includes(expectUpper)) {
          issues.push({ severity: 'error', code: 'FOUR_LESSONS_CONFLICT', message: '解释称' + label + '涉及' + bs.join('/') + ',盘面上神为' + expectUpper });
        }
      }
    }
  }

  // 4) LESSON_TYPE_CONFLICT + MONTH_GENERAL + NOBLEMAN(课体名/月将名/贵人)
  const ltZh: Record<string, string> = { 'zei-ke': '贼克', 'bi-yong': '比用', 'she-hai': '涉害', 'yao-ke': '遥克', 'mao-xing': '昴星', 'bie-ze': '别责', 'ba-zhuan': '八专', 'fu-yin': '伏吟', 'fan-yin': '返吟' };
  const ltName = ltZh[features.lessonType] ?? features.lessonType;
  // Stage 6-K:精确捕获 2 字课体名(容忍「贼克课」尾缀「课」)
  const ltRe = new RegExp('(课体|课式)(?:是|为|属)?\s*([' + '贼克比用涉害遥克昴星别责八专伏吟返吟' + ']{2})', 'g');
  const ltMs = allText.match(ltRe);
  if (ltMs) {
    for (const m of ltMs) {
      const mm = new RegExp('(课体|课式)(?:是|为|属)?\s*([' + '贼克比用涉害遥克昴星别责八专伏吟返吟' + ']{2})').exec(m);
      if (!mm) continue;
      if (mm[2] !== ltName) {
        issues.push({ severity: 'error', code: 'LESSON_TYPE_CONFLICT', message: '解释称课体为' + mm[2] + ',盘面课体为' + ltName });
      }
    }
  }
  // 月将名(登明/河魁/…)
  const mgName = chart.monthGeneral.name;
  const mgRe = new RegExp('(月将)(?:是|为|在)?\s*([神大功太天胜小传从河登][后吉曹冲罡乙光吉送魁明])', 'g');
  const mgMs = allText.match(mgRe);
  if (mgMs) {
    for (const m of mgMs) {
      const claimed = m.slice(-2);
      if (claimed !== mgName) {
        issues.push({ severity: 'error', code: 'MONTH_GENERAL_CONFLICT', message: '解释称月将为' + claimed + ',盘面月将为' + mgName });
      }
    }
  }
  // 贵人支
  const gui = features.nobleman;
  const guiRe = /(贵人|贵神)(?:在|临|为|是)?s*([子丑寅卯辰巳午未申酉戌亥])/g;
  const guiMs = allText.match(guiRe);
  if (guiMs) {
    for (const m of guiMs) {
      const b = m.replace(/贵人|贵神|在|临|为|是/, '').slice(-1);
      if (BRANCHES.includes(b) && b !== gui) {
        issues.push({ severity: 'error', code: 'NOBLEMAN_CONFLICT', message: '解释称贵人在' + b + ',盘面贵人在' + gui });
      }
    }
  }

  // 5) Stage 6-J,§32/§33:ELEMENT_RELATION_CONFLICT
  //    模型不得自行计算五行生克;凡以干支(地支/天干)配对声称"X生Y / X克Y",
  //    必须与 relationOfFiveElements 的冻结表一致,否则 fail closed。
  const TOKEN = '[子丑寅卯辰巳午未申酉戌亥甲乙丙丁戊己庚辛壬癸]';
  const ELEM_WORD = '[水火木金土]';
  const elemOfToken = (t: string): string => {
    if (BRANCH_ELEMENT[t as LiurenBranch]) return BRANCH_ELEMENT[t as LiurenBranch];
    if (STEM_ELEMENT[t as keyof typeof STEM_ELEMENT]) return STEM_ELEMENT[t as keyof typeof STEM_ELEMENT];
    return '';
  };
  const relRe = new RegExp('(' + TOKEN + ')(' + ELEM_WORD + ')?(生|克)(' + TOKEN + ')(' + ELEM_WORD + ')?', 'g');
  const relMs = allText.match(relRe);
  if (relMs) {
    for (const m of relMs) {
      const mm = new RegExp('(' + TOKEN + ')(' + ELEM_WORD + ')?(生|克)(' + TOKEN + ')(' + ELEM_WORD + ')?').exec(m);
      if (!mm) continue;
      const aTok = mm[1]; const aDecl = mm[2]; const op = mm[3]; const bTok = mm[4]; const bDecl = mm[5];
      const aElem = elemOfToken(aTok);
      const bElem = elemOfToken(bTok);
      if (!aElem || !bElem) continue;
      const actual = relationOfFiveElements(aElem as never, bElem as never);
      const claimed = op === '生' ? 'GENERATES' : 'CONTROLS';
      // 1) 声明五行词与实际五行不符(如"午土")
      const elemZh: Record<string, string> = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
      if (aDecl && aDecl !== elemZh[aElem]) {
        issues.push({ severity: 'error', code: 'ELEMENT_RELATION_CONFLICT', message: '解释称' + aTok + aDecl + ',实际' + aTok + '属' + elemZh[aElem] });
        continue;
      }
      if (bDecl && bDecl !== elemZh[bElem]) {
        issues.push({ severity: 'error', code: 'ELEMENT_RELATION_CONFLICT', message: '解释称' + bTok + bDecl + ',实际' + bTok + '属' + elemZh[bElem] });
        continue;
      }
      // 2) 生克关系与冻结表冲突(如"辰土生寅木"实际寅木克辰土)
      if (actual !== claimed) {
        const actualZh = actual === 'GENERATES' ? '生' : actual === 'CONTROLS' ? '克' : actual === 'GENERATED_BY' ? '被生' : actual === 'CONTROLLED_BY' ? '被克' : '无直接生克';
        issues.push({ severity: 'error', code: 'ELEMENT_RELATION_CONFLICT', message: '解释称' + aTok + op + bTok + ',deterministic 关系为' + aTok + actualZh + bTok });
      }
    }
  }

  // 5.5) Stage 6-K,§29:LIUQIN_CONFLICT —— 三传/四课六亲必须与 deterministic liuqin 一致
  const liuqinOf = features.liuqin;
  if (liuqinOf) {
    const liuqinRe = new RegExp('(初传|中传|末传)[^。，,;、]{0,6}(父母|兄弟|子孙|妻财|官鬼)', 'g');
    const liuqinMs = allText.match(liuqinRe);
    if (liuqinMs) {
      for (const m of liuqinMs) {
        const mm = /(初传|中传|末传)[^。，,;、]{0,6}(父母|兄弟|子孙|妻财|官鬼)/.exec(m);
        if (!mm) continue;
        const idx = mm[1] === '初传' ? 0 : mm[1] === '中传' ? 1 : 2;
        const actual = liuqinOf.transmissions[idx]?.liuqin;
        if (actual && mm[2] !== actual) {
          issues.push({ severity: 'error', code: 'LIUQIN_CONFLICT', message: '解释称' + mm[1] + '为' + mm[2] + ',deterministic 为' + actual });
        }
      }
    }
    const lessonLiuqinRe = new RegExp('第([一二三四])课[^。，,;、]{0,8}(父母|兄弟|子孙|妻财|官鬼)', 'g');
    const lessonLiuqinMs = allText.match(lessonLiuqinRe);
    if (lessonLiuqinMs) {
      const CN = { 一: 0, 二: 1, 三: 2, 四: 3 };
      for (const m of lessonLiuqinMs) {
        const mm = /第([一二三四])课[^。，,;、]{0,8}(父母|兄弟|子孙|妻财|官鬼)/.exec(m);
        if (!mm) continue;
        const actual = liuqinOf.lessons[CN[mm[1] as '一' | '二' | '三' | '四']]?.upperLiuqin;
        if (actual && mm[2] !== actual) {
          issues.push({ severity: 'error', code: 'LIUQIN_CONFLICT', message: '解释称第' + mm[1] + '课上神为' + mm[2] + ',deterministic 为' + actual });
        }
      }
    }
  }

  // 5.6) Stage 6-K,§30:TRANSMISSION_GENERAL_CONFLICT —— 三传天将必须与 deterministic 布将一致
  if (features.transmissionGenerals) {
    const genNames = '(贵人|螣蛇|朱雀|六合|勾陈|青龙|天空|白虎|太常|玄武|太阴|天后)';
    const genRe = new RegExp('(初传|中传|末传)[^。，,;、]{0,6}' + genNames, 'g');
    const genMs = allText.match(genRe);
    if (genMs) {
      for (const m of genMs) {
        const mm = new RegExp('(初传|中传|末传)[^。，,;、]{0,6}' + genNames).exec(m);
        if (!mm) continue;
        const idx = mm[1] === '初传' ? 0 : mm[1] === '中传' ? 1 : 2;
        const actual = features.transmissionGenerals[idx]?.general;
        if (actual && mm[2] !== actual) {
          issues.push({ severity: 'error', code: 'TRANSMISSION_GENERAL_CONFLICT', message: '解释称' + mm[1] + '天将为' + mm[2] + ',deterministic 为' + actual });
        }
      }
    }
  }

  // 6) Stage 6-J,§34/§36:UNSUPPORTED_FACT_CLAIM(negation-aware)
  //    神煞/流年/六亲/驿马/劫财/印星/十神 等未计算事实,出现在非否定语境 → fail closed。
  // Stage 6-K:六亲已成为确定性 Feature(移除);加入八字十神术语防跨体系偷概念(§36)
  const UNSUPPORTED_TERMS = ['驿马', '劫财', '印星', '十神', '比肩', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印', '神煞', '流年', '桃花', '纳音', '外应', '应期'];
  // 注意:'未' 本身是地支(未土),不得作为裸否定词(仅允许「未纳入/未涉及/未包含/未计算/未涵盖」句式)
  const negRe = /(不|无|非|没有|尚未|暂不|不得)[\s\S]{0,8}$/;
  for (const term of UNSUPPORTED_TERMS) {
    let idx = allText.indexOf(term);
    while (idx !== -1) {
      const before = allText.slice(Math.max(0, idx - 10), idx);
      const negated = negRe.test(before) || /未(纳入|涉及|包含|计算|涵盖)/.test(allText.slice(Math.max(0, idx - 10), idx + 6));
      if (!negated) {
        issues.push({ severity: 'error', code: 'UNSUPPORTED_FACT_CLAIM', message: term + ' 非本盘 Calculator 输出,不得作为确定性事实断言(§34)' });
        break;
      }
      idx = allText.indexOf(term, idx + 1);
    }
  }

  return issues;
}