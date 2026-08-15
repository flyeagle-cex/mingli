/**
 * liuren(大六壬)确定性常量表(Stage 6-E,自持,不依赖外部库内部)
 * 规则口径:《六壬大全》主流口径;流派分歧处诚实标注。
 */
import type { LiurenStem, LiurenBranch, LiurenElement, MonthGeneral, HeavenGeneral } from '@fate-platform/schemas';

export const STEMS: readonly LiurenStem[] = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
export const BRANCHES: readonly LiurenBranch[] = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

/** 天干五行 */
export const STEM_ELEMENT: Record<LiurenStem, LiurenElement> = {
  甲:'wood', 乙:'wood', 丙:'fire', 丁:'fire', 戊:'earth', 己:'earth', 庚:'metal', 辛:'metal', 壬:'water', 癸:'water',
};

/** 地支五行(本气) */
export const BRANCH_ELEMENT: Record<LiurenBranch, LiurenElement> = {
  子:'water', 丑:'earth', 寅:'wood', 卯:'wood', 辰:'earth', 巳:'fire',
  午:'fire', 未:'earth', 申:'metal', 酉:'metal', 戌:'earth', 亥:'water',
};

/** 天干阴阳 */
export const STEM_YIN_YANG: Record<LiurenStem, 'yang' | 'yin'> = {
  甲:'yang', 乙:'yin', 丙:'yang', 丁:'yin', 戊:'yang', 己:'yin', 庚:'yang', 辛:'yin', 壬:'yang', 癸:'yin',
};

/** 地支阴阳 */
export const BRANCH_YIN_YANG: Record<LiurenBranch, 'yang' | 'yin'> = {
  子:'yang', 丑:'yin', 寅:'yang', 卯:'yin', 辰:'yang', 巳:'yin', 午:'yang', 未:'yin', 申:'yang', 酉:'yin', 戌:'yang', 亥:'yin',
};

/** 五行相生:a 生 b */
const GENERATES: ReadonlyArray<readonly [LiurenElement, LiurenElement]> = [
  ['wood','fire'],['fire','earth'],['earth','metal'],['metal','water'],['water','wood'],
];

/** 五行相克:a 克 b */
const CONTROLS: ReadonlyArray<readonly [LiurenElement, LiurenElement]> = [
  ['wood','earth'],['earth','water'],['water','fire'],['fire','metal'],['metal','wood'],
];

export function elementGenerates(a: LiurenElement, b: LiurenElement): boolean {
  return GENERATES.some(([x, y]) => x === a && y === b);
}
export function elementControls(a: LiurenElement, b: LiurenElement): boolean {
  return CONTROLS.some(([x, y]) => x === a && y === b);
}
/** 天盘支克地盘支? */
export function heavenControlsEarth(heaven: LiurenBranch, earth: LiurenBranch): boolean {
  return elementControls(BRANCH_ELEMENT[heaven], BRANCH_ELEMENT[earth]);
}

/** 干寄宫(日干寄支;《六壬大全》口径) */
export const STEM_HIDDEN_BRANCH: Record<LiurenStem, LiurenBranch> = {
  甲:'寅', 乙:'辰', 丙:'巳', 丁:'未', 戊:'巳', 己:'未', 庚:'申', 辛:'戌', 壬:'亥', 癸:'丑',
};

/** 中气 → 月将(主流口径:太阳过宫,以中气为界) */
export const ZHONGQI_MONTH_GENERAL: Record<string, MonthGeneral> = {
  雨水:'登明', 春分:'河魁', 谷雨:'从魁', 小满:'传送', 夏至:'小吉', 大暑:'胜光',
  处暑:'太乙', 秋分:'天罡', 霜降:'太冲', 小雪:'功曹', 冬至:'大吉', 大寒:'神后',
};

/** 月将 → 支 */
export const MONTH_GENERAL_BRANCH: Record<MonthGeneral, LiurenBranch> = {
  登明:'亥', 河魁:'戌', 从魁:'酉', 传送:'申', 小吉:'未', 胜光:'午',
  太乙:'巳', 天罡:'辰', 太冲:'卯', 功曹:'寅', 大吉:'丑', 神后:'子',
};

/** 十二天将顺序(布将基准;《六壬大全》十二将序) */
export const GENERAL_ORDER: readonly HeavenGeneral[] = [
  '贵人','螣蛇','朱雀','六合','勾陈','青龙','天空','白虎','太常','玄武','太阴','天后',
];

/**
 * 贵人口诀(主流):甲戊庚牛羊,乙己鼠猴乡,丙丁猪鸡位,壬癸蛇兔藏,六辛逢马虎。
 * 阳贵(昼贵)/阴贵(夜贵)。
 */
export const NOBLEMAN_TABLE: Record<LiurenStem, { yang: LiurenBranch; yin: LiurenBranch }> = {
  甲:{ yang:'丑', yin:'未' }, 戊:{ yang:'丑', yin:'未' }, 庚:{ yang:'丑', yin:'未' },
  乙:{ yang:'子', yin:'申' }, 己:{ yang:'子', yin:'申' },
  丙:{ yang:'亥', yin:'酉' }, 丁:{ yang:'亥', yin:'酉' },
  壬:{ yang:'巳', yin:'卯' }, 癸:{ yang:'巳', yin:'卯' },
  辛:{ yang:'午', yin:'寅' },
};

/** 昼夜:卯~申为昼(day),酉~寅为夜(night);占时支判定 */
export function periodOf(branch: LiurenBranch): 'day' | 'night' {
  const dayBranches: LiurenBranch[] = ['卯','辰','巳','午','未','申'];
  return dayBranches.includes(branch) ? 'day' : 'night';
}

/** 占时:时辰 → 地支(23-01 子, 01-03 丑, …;午时 11-13, 未时 13-15) */
export function zhiOfHour(hour: number): LiurenBranch {
  const idx = Math.floor(((hour + 1) % 24) / 2); // 23→0(子),0→0,1→1(丑)…
  return BRANCHES[idx];
}

export const LIUREN_ENGINE_VERSION = 'liuren@0.1.0';
