/**
 * liuren(大六壬)Calculator(Stage 6-E)— 确定性排盘引擎(自研)
 * 规则口径:《六壬大全》主流口径(月将以中气定;四课三传九宗门;贵人昼夜)。
 * 本文件只做确定性计算,不解释命盘。
 *
 * 算法步骤:
 * 1. 干支:日干支/时干支(复用 lunar-javascript Solar/Lunar);
 * 2. 月将:以最近中气定月将(雨水→登明…);
 * 3. 占时:时辰支(23-01 子…);
 * 4. 天地盘:地盘固定,天盘 = 月将加时(月将支置于占时支位,其余顺排);
 * 5. 四课:干上神/干阴神/支上神/支阴神;
 * 6. 三传:九宗门取传(贼克→比用→涉害→遥克→昴星→别责→八专→伏吟→返吟);
 * 7. 贵人/天将:贵人口诀昼夜取用,十二天将布盘。
 */
import { Solar } from 'lunar-javascript';
import type {
  LiurenBranch, LiurenStem, LiurenChartData, LiurenPlates, LiurenLesson,
  LiurenTransmissions, LessonType, MonthGeneral, HeavenGeneral,
} from '@fate-platform/schemas';
import {
  BRANCHES, STEM_ELEMENT, BRANCH_ELEMENT, STEM_HIDDEN_BRANCH,
  ZHONGQI_MONTH_GENERAL, MONTH_GENERAL_BRANCH, GENERAL_ORDER, NOBLEMAN_TABLE,
  periodOf, zhiOfHour, heavenControlsEarth, elementGenerates, elementControls,
  STEM_YIN_YANG, BRANCH_YIN_YANG,
  LIUREN_ENGINE_VERSION,
} from './constants.js';

const ZHONGQI_NAMES = ['雨水','春分','谷雨','小满','夏至','大暑','处暑','秋分','霜降','小雪','冬至','大寒'];

export interface LiurenNormalizedInput {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  /** IANA 时区(城市解析时 = 城市时区;中国大陆 = Asia/Shanghai) */
  timezone: string;
  /** Stage 6-I:解析后的 canonical 城市(可选;Calculator 不依赖经纬度起课,§24) */
  location?: import('../location/chinese-cities.js').ResolvedChineseLocation;
  question?: string;
}

function branchIndex(b: LiurenBranch): number { return BRANCHES.indexOf(b); }
function branchAt(i: number): LiurenBranch { return BRANCHES[((i % 12) + 12) % 12]; }

/** 地盘固定序(子在正北,顺时针:子丑寅卯辰巳午未申酉戌亥) */
const EARTH = BRANCHES;

/** 天盘:heavenAt[earthIdx] = 天盘支;月将支置于占时支位 */
function buildHeavenPlate(monthGeneralBranch: LiurenBranch, zhanShi: LiurenBranch): LiurenBranch[] {
  const mg = branchIndex(monthGeneralBranch);
  const zs = branchIndex(zhanShi);
  const heaven = new Array<LiurenBranch>(12);
  for (let e = 0; e < 12; e++) {
    // 天盘顺时针:月将支位于地盘占时支位,其余顺排
    heaven[e] = branchAt(mg + (e - zs));
  }
  return heaven;
}

/** 最近中气(以当天为界,含当天) */
function prevZhongqiName(y: number, m: number, d: number): { name: string; date: string } | null {
  const target = Date.UTC(y, m - 1, d);
  const moments: Array<{ name: string; ts: number }> = [];
  for (const yy of [y - 1, y, y + 1]) {
    const solar = Solar.fromYmd(yy, 6, 1);
    const table = solar.getLunar().getJieQiTable();
    for (const name of ZHONGQI_NAMES) {
      const v = table[name];
      if (v && v.toYmd) {
        const parts = v.toYmd().split('-').map(Number);
        moments.push({ name, ts: Date.UTC(parts[0], parts[1] - 1, parts[2]) });
      }
    }
  }
  moments.sort((a, b) => a.ts - b.ts);
  let prev: { name: string; ts: number } | null = null;
  for (const mm of moments) if (mm.ts <= target) prev = mm;
  return prev ? { name: prev.name, date: new Date(prev.ts).toISOString().slice(0, 10) } : null;
}

/** 日干支/时干支:复用 lunar-javascript Solar */
function getGanzhi(date: string, time: string): { day: { stem: LiurenStem; branch: LiurenBranch }; hour: { stem: LiurenStem; branch: LiurenBranch } } {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const solar = Solar.fromYmdHms(y, m, d, hh, mm, 0);
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();
  const dayStem = ec.getDayGan() as LiurenStem;
  const dayBranch = ec.getDayZhi() as LiurenBranch;
  const timeStem = ec.getTimeGan() as LiurenStem;
  const timeBranch = ec.getTimeZhi() as LiurenBranch;
  return { day: { stem: dayStem, branch: dayBranch }, hour: { stem: timeStem, branch: timeBranch } };
}

/** 四课(§:干上神/干阴神/支上神/支阴神) */
function buildFourLessons(dayStem: LiurenStem, dayBranch: LiurenBranch, heaven: LiurenBranch[]): LiurenLesson[] {
  const ganHidden = STEM_HIDDEN_BRANCH[dayStem];
  const k1 = heaven[branchIndex(ganHidden)];   // 干上神
  const k2 = heaven[branchIndex(k1)];          // 干阴神
  const k3 = heaven[branchIndex(dayBranch)];   // 支上神
  const k4 = heaven[branchIndex(k3)];          // 支阴神
  return [
    { order: 1, lowerBranch: ganHidden, upperBranch: k1, role: 'gan' },
    { order: 2, lowerBranch: k1, upperBranch: k2, role: 'gan' },
    { order: 3, lowerBranch: dayBranch, upperBranch: k3, role: 'zhi' },
    { order: 4, lowerBranch: k3, upperBranch: k4, role: 'zhi' },
  ];
}

/** 四课中的上下克(heaven 克 earth → 上克下;earth 克 heaven → 下贼上) */
interface KeInfo { lesson: LiurenLesson; kind: 'ke' | 'zei'; }
function findKe(lessons: LiurenLesson[]): KeInfo[] {
  const out: KeInfo[] = [];
  for (const l of lessons) {
    const hc = heavenControlsEarth(l.upperBranch, l.lowerBranch);
    const ec = heavenControlsEarth(l.lowerBranch, l.upperBranch);
    if (ec) out.push({ lesson: l, kind: 'zei' });       // 下贼上优先
    else if (hc) out.push({ lesson: l, kind: 'ke' });   // 上克下
  }
  return out;
}

/** 三传递进:初传支 → 中传(初传支在天盘上神)→ 末传(中传支上神) */
function transmissionsFrom(initial: LiurenBranch, heaven: LiurenBranch[]): LiurenTransmissions {
  const middle = heaven[branchIndex(initial)];
  const fin = heaven[branchIndex(middle)];
  return { initial, middle, final: fin, faYong: initial };
}

/** 课体检测:伏吟(月将=占时)/返吟(月将冲占时) */
function isFuYin(mg: LiurenBranch, zs: LiurenBranch): boolean { return mg === zs; }
function isFanYin(mg: LiurenBranch, zs: LiurenBranch): boolean {
  return (branchIndex(mg) - branchIndex(zs) + 12) % 12 === 6;
}
/** 干支同宫(八专):日干寄宫 = 日支 */
function isBaZhuan(dayStem: LiurenStem, dayBranch: LiurenBranch): boolean {
  return STEM_HIDDEN_BRANCH[dayStem] === dayBranch;
}

/**
 * 九宗门取传(主流口径):
 * 1 贼克(下贼上优先,无则上克下);2 比用(取与日干同阴阳);3 涉害(涉害深者);
 * 4 遥克(上神克日干→蒿矢,日干克上神→弹射);5 昴星(阳日取酉上神,阴日取天盘酉下);
 * 6 别责(三课重复无克:阳日干合,阴日支三合);7 八专(干支同位:阳日干上神顺三,阴日支上神顺三);
 * 8 伏吟(天地同位);9 返吟(天地对冲)。
 */
function takeTransmissions(
  lessons: LiurenLesson[], dayStem: LiurenStem, dayBranch: LiurenBranch,
  heaven: LiurenBranch[], monthGeneralBranch: LiurenBranch, zhanShi: LiurenBranch,
): { transmissions: LiurenTransmissions; lessonType: LessonType } {
  const kes = findKe(lessons);
  const zeis = kes.filter((k) => k.kind === 'zei');
  const kesOnly = kes.filter((k) => k.kind === 'ke');

  // 1 贼克:下贼上优先;发用 = 克者(上克下取上神,下贼上取下神;元首/重审口径)
  const faYongOf = (k: KeInfo): LiurenBranch => k.kind === 'zei' ? k.lesson.lowerBranch : k.lesson.upperBranch;
  if (zeis.length > 0) {
    if (zeis.length === 1) return { transmissions: transmissionsFrom(faYongOf(zeis[0]), heaven), lessonType: 'zei-ke' };
    // 2 比用:取与日干同阴阳者(克者之阴阳)
    const same = zeis.filter((z) => BRANCH_YINYANG(faYongOf(z)) === STEM_YINYANG(dayStem));
    if (same.length > 0) return { transmissions: transmissionsFrom(faYongOf(same[0]), heaven), lessonType: 'bi-yong' };
    return { transmissions: transmissionsFrom(faYongOf(zeis[0]), heaven), lessonType: 'bi-yong' };
  }
  if (kesOnly.length > 0) {
    if (kesOnly.length === 1) return { transmissions: transmissionsFrom(faYongOf(kesOnly[0]), heaven), lessonType: 'zei-ke' };
    const same = kesOnly.filter((k) => BRANCH_YINYANG(faYongOf(k)) === STEM_YINYANG(dayStem));
    return { transmissions: transmissionsFrom(faYongOf((same[0] ?? kesOnly[0])), heaven), lessonType: 'bi-yong' };
  }

  // 3 涉害:无贼克;四课中涉害深浅(简化:取上下相克课中的深者;主流口径)
  const sheHai = lessons.filter((l) => heavenControlsEarth(l.upperBranch, l.lowerBranch) || heavenControlsEarth(l.lowerBranch, l.upperBranch));
  if (sheHai.length > 0) {
    // 涉害深浅:从地盘本位顺数至上神(一周),统计克数
    const depths = sheHai.map((l) => {
      let depth = 0;
      let cur = branchIndex(l.lowerBranch);
      for (let i = 0; i < 12; i++) {
        const earth = branchAt(cur);
        const heavenB = heaven[cur];
        if (heavenControlsEarth(heavenB, earth) || heavenControlsEarth(earth, heavenB)) depth++;
        cur = (cur + 1) % 12;
      }
      return { lesson: l, depth };
    });
    depths.sort((a, b) => b.depth - a.depth);
    const sheKe: KeInfo = { lesson: depths[0].lesson, kind: heavenControlsEarth(depths[0].lesson.upperBranch, depths[0].lesson.lowerBranch) ? 'ke' : 'zei' };
    return { transmissions: transmissionsFrom(faYongOf(sheKe), heaven), lessonType: 'she-hai' };
  }

  // 4 遥克:四课无克;上神与日干相克
  const ganStem = dayStem;
  const yaoKe = lessons.filter((l) => {
    const upperEle = BRANCH_ELEMENT[l.upperBranch];
    const ganEle = STEM_ELEMENT[ganStem];
    return elementControls(upperEle, ganEle) || elementControls(ganEle, upperEle);
  });
  if (yaoKe.length > 0) {
    // 蒿矢(上神克日干)优先
    const haoShi = yaoKe.filter((l) => elementControls(BRANCH_ELEMENT[l.upperBranch], STEM_ELEMENT[ganStem]));
    const picked = (haoShi[0] ?? yaoKe[0]).upperBranch;
    return { transmissions: transmissionsFrom(picked, heaven), lessonType: 'yao-ke' };
  }

  // 5 昴星:阳日取酉上神,阴日取天盘酉下临之地盘支
  if (STEM_YINYANG(dayStem) === 'yang') {
    const youIdx = branchIndex('酉');
    return { transmissions: transmissionsFrom(heaven[youIdx], heaven), lessonType: 'mao-xing' };
  }
  const youHeaven = heaven.findIndex((h) => h === '酉');
  return { transmissions: transmissionsFrom(branchAt(youHeaven), heaven), lessonType: 'mao-xing' };

  // 6 别责 / 7 八专 / 8 伏吟 / 9 返吟 —— 由上层根据结构判断(见 calculateChart)
}

function STEM_YINYANG(s: LiurenStem): 'yang' | 'yin' { return STEM_YIN_YANG[s]; }
function BRANCH_YINYANG(b: LiurenBranch): 'yang' | 'yin' { return BRANCH_YIN_YANG[b]; }

/** 布天将:贵人起,十二天将顺/逆布于天盘 */
function buildGenerals(
  heaven: LiurenBranch[], noblemanBranch: LiurenBranch, direction: 'forward' | 'backward',
): Array<{ branch: LiurenBranch; general: HeavenGeneral | null }> {
  const nobleIdx = heaven.findIndex((h) => h === noblemanBranch); // 贵人所在天盘位
  const start = nobleIdx >= 0 ? nobleIdx : 0;
  const out: Array<{ branch: LiurenBranch; general: HeavenGeneral | null }> = [];
  for (let e = 0; e < 12; e++) {
    const offset = (e - start + 12) % 12;
    const gi = direction === 'forward' ? offset : (12 - offset) % 12;
    out.push({ branch: heaven[e], general: GENERAL_ORDER[gi] });
  }
  return out;
}

export function calculateLiurenChart(n: LiurenNormalizedInput): {
  chart: LiurenChartData;
  warnings: string[];
  provenance: Array<{ kind: string; id: string; version?: string; description?: string }>;
} {
  const warnings: string[] = [];
  const [y, m, d] = n.date.split('-').map(Number);
  const [hh] = n.time.split(':').map(Number);
  const gz = getGanzhi(n.date, n.time);
  const dayStem = gz.day.stem;
  const dayBranch = gz.day.branch;
  const hourBranch = gz.hour.branch;
  const zhanShi = hourBranch;

  // 月将:最近中气
  const zq = prevZhongqiName(y, m, d);
  if (!zq) warnings.push('无法确定最近中气,月将缺省为登明(可能超出支持范围)。');
  const mgName: MonthGeneral = (zq && ZHONGQI_MONTH_GENERAL[zq.name]) ?? '登明';
  const monthGeneralBranch = MONTH_GENERAL_BRANCH[mgName];

  // 天地盘
  const heaven = buildHeavenPlate(monthGeneralBranch, zhanShi);
  const plates: LiurenPlates = {
    entries: EARTH.map((earthBranch, i) => ({
      earthBranch, heavenBranch: heaven[i],
      dunGan: undefined, general: null,
    })),
  };

  // 四课
  const fourLessons = buildFourLessons(dayStem, dayBranch, heaven);

  // 三传(九宗门;含伏吟/返吟/八专/别责 特殊判定)
  const fuYin = isFuYin(monthGeneralBranch, zhanShi);
  const fanYin = isFanYin(monthGeneralBranch, zhanShi);
  const baZhuan = isBaZhuan(dayStem, dayBranch);
  let lessonType: LessonType;
  let transmissions: LiurenTransmissions;

  if (fuYin) {
    // 伏吟:有克取克,无克阳日取干上神(寄宫),阴日取支上神
    const kes = findKe(fourLessons);
    if (kes.length > 0) {
      transmissions = transmissionsFrom(kes[0].lesson.upperBranch, heaven);
    } else if (STEM_YINYANG(dayStem) === 'yang') {
      transmissions = transmissionsFrom(STEM_HIDDEN_BRANCH[dayStem], heaven);
    } else {
      transmissions = transmissionsFrom(dayBranch, heaven);
    }
    lessonType = 'fu-yin';
  } else if (fanYin) {
    // 返吟:有克取克,无克取与日干相冲者(简化:取日支冲)
    const kes = findKe(fourLessons);
    if (kes.length > 0) {
      transmissions = transmissionsFrom(kes[0].lesson.upperBranch, heaven);
    } else {
      const chong = branchAt(branchIndex(dayBranch) + 6);
      transmissions = transmissionsFrom(chong, heaven);
    }
    lessonType = 'fan-yin';
  } else if (baZhuan) {
    // 八专:阳日取干上神顺数三位,阴日取支上神顺数三位(中末传顺推)
    const start = STEM_YINYANG(dayStem) === 'yang' ? STEM_HIDDEN_BRANCH[dayStem] : dayBranch;
    const t1 = heaven[branchIndex(start)];
    const t2 = heaven[branchIndex(t1)];
    const t3 = heaven[branchIndex(t2)];
    transmissions = { initial: t1, middle: t2, final: t3, faYong: t1 };
    lessonType = 'ba-zhuan';
  } else {
    const t = takeTransmissions(fourLessons, dayStem, dayBranch, heaven, monthGeneralBranch, zhanShi);
    transmissions = t.transmissions;
    lessonType = t.lessonType;
    // 别责:三课重复且无克(四课中只有 3 个不同上神)
    const distinctUpper = new Set(fourLessons.map((l) => l.upperBranch)).size;
    if (lessonType === 'zei-ke' && distinctUpper < 4 && findKe(fourLessons).length === 0) {
      lessonType = 'bie-ze';
    }
  }

  // 贵人(昼夜)
  const period = periodOf(zhanShi);
  const noble = NOBLEMAN_TABLE[dayStem];
  const activeGui = period === 'day' ? noble.yang : noble.yin;
  // 布将顺逆:贵人在地盘巳/午/未/申/酉/戌(阳位)顺布,否则逆布(主流口径)
  const guiIdx = branchIndex(activeGui);
  const direction: 'forward' | 'backward' = (guiIdx >= 4 && guiIdx <= 9) ? 'forward' : 'backward';

  const nobleman = {
    dayStem, yangGui: noble.yang, yinGui: noble.yin, activeGui, period, direction,
  };

  // 天将分布
  const generals = buildGenerals(heaven, activeGui, direction);
  // 将天将回填到盘面
  plates.entries.forEach((entry, i) => {
    entry.general = generals[i]?.general ?? null;
  });

  const chart: LiurenChartData = {
    dayGanzhi: { stem: dayStem, branch: dayBranch },
    hourGanzhi: { stem: gz.hour.stem, branch: gz.hour.branch },
    monthGeneral: { name: mgName, branch: monthGeneralBranch },
    zhanShi,
    period,
    plates,
    fourLessons,
    transmissions,
    lessonType,
    nobleman,
    generals,
  };

  warnings.push('月将以中气定将(雨水→登明…);贵人昼夜按占时(卯~申昼/酉~寅夜);布将顺逆为主流口径,流派差异见 ADR。');

  return {
    chart,
    warnings,
    provenance: [
      { kind: 'algorithm', id: 'liuren-engine', version: LIUREN_ENGINE_VERSION, description: '大六壬天地盘/四课/三传/贵人/天将确定性计算(自研,《六壬大全》主流口径)' },
      { kind: 'rule', id: 'liuren-month-general', version: '1', description: '月将以最近中气定(雨水→登明/春分→河魁/…/大寒→神后)' },
      { kind: 'rule', id: 'liuren-nine-clan', version: '1', description: '三传九宗门:贼克→比用→涉害→遥克→昴星→别责→八专→伏吟→返吟' },
      { kind: 'rule', id: 'liuren-nobleman', version: '1', description: '贵人口诀:甲戊庚牛羊,乙己鼠猴乡,丙丁猪鸡位,壬癸蛇兔藏,六辛逢马虎;昼夜取用' },
    ],
  };
}