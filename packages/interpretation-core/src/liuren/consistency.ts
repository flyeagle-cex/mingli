/**
 * Liuren Consistency Guard(Stage 6-E,§21/§22)
 * - 扩展现有 Guard 而非绕过;fail closed;
 * - 检测:FOUR_LESSONS_CONFLICT / THREE_TRANSMISSIONS_CONFLICT / INITIAL_TRANSMISSION_CONFLICT /
 *         LESSON_TYPE_CONFLICT / INVALID_FEATURE_REF / WRONG_METHOD_EVIDENCE / UNSUPPORTED_FACT_CLAIM;
 * - 依 Calculator 能力增加:MONTH_GENERAL_CONFLICT / NOBLEMAN_CONFLICT。
 */
import type { LiurenChartData, LiurenFeatureSet, LiurenInterpretation, LiurenInterpretationSection, LiurenBranch } from '@fate-platform/schemas';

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
] as const;

const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

function sectionsOf(interp: LiurenInterpretation): LiurenInterpretationSection[] {
  const out: LiurenInterpretationSection[] = [interp.summary, interp.transmissionsSection];
  if (interp.structure) out.push(...interp.structure);
  if (interp.generalsSection) out.push(interp.generalsSection);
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
  for (const s of sections) {
    for (const fid of s.featureIds ?? []) {
      if (!features.featureIds.includes(fid)) {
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
    // 格式 1:"第一课戌加申" → lower=戌, upper=申
    const pairRe = new RegExp(label + '(?:为|是|:)?\s*([子丑寅卯辰巳午未申酉戌亥])\s*(?:加|/|→)\s*([子丑寅卯辰巳午未申酉戌亥])', 'g');
    const pairMs = allText.match(pairRe);
    if (pairMs) {
      for (const m of pairMs) {
        const mm = /([子丑寅卯辰巳午未申酉戌亥])\s*(?:加|\/|→)\s*([子丑寅卯辰巳午未申酉戌亥])/.exec(m);
        if (mm && mm[2] !== expectUpper) {
          issues.push({ severity: 'error', code: 'FOUR_LESSONS_CONFLICT', message: '解释称' + label + '上神为' + mm[2] + ',盘面为' + expectUpper });
        }
      }
      continue;
    }
    // 格式 2:"第一课上神为X" / "第一课为X"
    const singleRe = new RegExp(label + '(?:上神)?(?:为|是)?\s*([子丑寅卯辰巳午未申酉戌亥])', 'g');
    const singleMs = allText.match(singleRe);
    if (singleMs) {
      for (const m of singleMs) {
        const b = m.replace(label, '').replace(/上神|为|是/, '').slice(-1);
        if (BRANCHES.includes(b) && b !== expectUpper) {
          issues.push({ severity: 'error', code: 'FOUR_LESSONS_CONFLICT', message: '解释称' + label + '上神为' + b + ',盘面为' + expectUpper });
        }
      }
    }
  }

  // 4) LESSON_TYPE_CONFLICT + MONTH_GENERAL + NOBLEMAN(课体名/月将名/贵人)
  const ltZh: Record<string, string> = { 'zei-ke': '贼克', 'bi-yong': '比用', 'she-hai': '涉害', 'yao-ke': '遥克', 'mao-xing': '昴星', 'bie-ze': '别责', 'ba-zhuan': '八专', 'fu-yin': '伏吟', 'fan-yin': '返吟' };
  const ltName = ltZh[features.lessonType] ?? features.lessonType;
  const ltRe = new RegExp('(课体|课式)(?:是|为|属)?\s*[' + '贼克比用涉害遥克昴星别责八专伏吟返吟' + ']{2}', 'g');
  const ltMs = allText.match(ltRe);
  if (ltMs) {
    for (const m of ltMs) {
      const claimed = m.replace(/课体|课式|是|为|属/, '');
      if (claimed !== ltName) {
        issues.push({ severity: 'error', code: 'LESSON_TYPE_CONFLICT', message: '解释称课体为' + claimed + ',盘面课体为' + ltName });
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

  // 5) UNSUPPORTED_FACT_CLAIM:盘面未提供的事实(神煞/流年等)
  if (/(神煞|流年|六亲)/.test(allText)) {
    issues.push({ severity: 'warning', code: 'UNSUPPORTED_FACT_CLAIM', message: '神煞/流年/六亲非本盘 Calculator 输出,不得作为确定性事实断言' });
  }

  return issues;
}