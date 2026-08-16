/**
 * liuren(大六壬)Chart 数据类型 — Stage 6-E 冻结
 * 定位:FortuneChart<T> 中 T 的正式类型;Calculator 唯一确定性输出。
 * 三层分离:Chart Truth(天地盘/四课/三传/贵人/天将,Calculator)→ Derived Features → AI Interpretation。
 */

import type { FortuneChart } from './fortune-chart.js';

/** 天干(十干) */
export type LiurenStem =
  | '甲' | '乙' | '丙' | '丁' | '戊'
  | '己' | '庚' | '辛' | '壬' | '癸';

/** 地支(十二支) */
export type LiurenBranch =
  | '子' | '丑' | '寅' | '卯' | '辰' | '巳'
  | '午' | '未' | '申' | '酉' | '戌' | '亥';

/** 五行 */
export type LiurenElement = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

/** Stage 6-K,§26:大六壬六亲(相对日干五行;ADR-016) */
export type LiurenLiuqin = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';

/** Stage 6-J,§26:确定性五行关系(a 相对 b;由 relationOfFiveElements 程序化输出) */
export type LiurenElementRelation =
  | 'GENERATES'
  | 'GENERATED_BY'
  | 'CONTROLS'
  | 'CONTROLLED_BY'
  | 'SAME'
  | 'NONE';

/** 月将(十二将;主流口径:以中气定将) */
export type MonthGeneral =
  | '神后' | '大吉' | '功曹' | '太冲' | '天罡' | '太乙'
  | '胜光' | '小吉' | '传送' | '从魁' | '河魁' | '登明';

/** 十二天将 */
export type HeavenGeneral =
  | '贵人' | '螣蛇' | '朱雀' | '六合' | '勾陈' | '青龙'
  | '天空' | '白虎' | '太常' | '玄武' | '太阴' | '天后';

/** 单支盘位(地盘/天盘共用;天盘支 = 地盘对应位置的天盘支) */
export interface LiurenPlateEntry {
  /** 地盘支(固定:子在正北,顺时针) */
  earthBranch: LiurenBranch;
  /** 天盘支(月将加时旋转后) */
  heavenBranch: LiurenBranch;
  /** 天盘支的遁干(五鼠遁按日干;IMPLEMENTED) */
  dunGan?: LiurenStem;
  /** 该地盘支上的天将(布将后) */
  general?: HeavenGeneral | null;
}

/** 天地盘 */
export interface LiurenPlates {
  entries: LiurenPlateEntry[];
}

/** 一课(上神 = 天盘支,下 = 地盘支) */
export interface LiurenLesson {
  /** 课序 1..4 */
  order: 1 | 2 | 3 | 4;
  /** 下支(地盘) */
  lowerBranch: LiurenBranch;
  /** 上神(天盘支) */
  upperBranch: LiurenBranch;
  /** 干/支标识 */
  role: 'gan' | 'zhi';
}

/** 三传 */
export interface LiurenTransmissions {
  /** 初传 */
  initial: LiurenBranch;
  /** 中传 */
  middle: LiurenBranch;
  /** 末传 */
  final: LiurenBranch;
  /** 发用(= 初传) */
  faYong: LiurenBranch;
}

/** 九宗门取传类别(课体大类) */
export type LessonType =
  | 'zei-ke' | 'bi-yong' | 'she-hai' | 'yao-ke'
  | 'mao-xing' | 'bie-ze' | 'ba-zhuan' | 'fu-yin' | 'fan-yin';

/** 贵人 */
export interface LiurenNobleman {
  /** 日干 */
  dayStem: LiurenStem;
  /** 阳贵(昼贵)支 */
  yangGui: LiurenBranch;
  /** 阴贵(夜贵)支 */
  yinGui: LiurenBranch;
  /** 实际使用(按占时昼夜) */
  activeGui: LiurenBranch;
  /** 昼夜:day/night */
  period: 'day' | 'night';
  /** 顺布/逆布 */
  direction: 'forward' | 'backward';
}

/** 四课/三传的干支配对 */
export interface LiurenChartData {
  /** 日干支 */
  dayGanzhi: { stem: LiurenStem; branch: LiurenBranch };
  /** 时干支(占时) */
  hourGanzhi: { stem: LiurenStem; branch: LiurenBranch };
  /** 月将 */
  monthGeneral: { name: MonthGeneral; branch: LiurenBranch };
  /** 占时支 */
  zhanShi: LiurenBranch;
  /** 昼夜 */
  period: 'day' | 'night';
  /** 天地盘 */
  plates: LiurenPlates;
  /** 四课 */
  fourLessons: LiurenLesson[];
  /** 三传 */
  transmissions: LiurenTransmissions;
  /** 课体(九宗门) */
  lessonType: LessonType;
  /** 贵人 */
  nobleman: LiurenNobleman;
  /** 天将分布(按地盘支序) */
  generals: Array<{ branch: LiurenBranch; general: HeavenGeneral | null }>;
}

/** 大六壬 Calculator 标准输出容器 */
export type LiurenFortuneChart = FortuneChart<LiurenChartData>;

/** 确定性 Derived Feature(§12;Feature Extractor 输出;全部可追溯 featureId) */
export interface LiurenFeatureSet {
  /** 日干支 */
  dayGanzhi: { stem: LiurenStem; branch: LiurenBranch };
  /** 时干支(占时) */
  hourGanzhi: { stem: LiurenStem; branch: LiurenBranch };
  /** 月将(名称+支) */
  monthGeneral: { name: MonthGeneral; branch: LiurenBranch };
  /** 占时支 */
  zhanShi: LiurenBranch;
  /** 昼夜 */
  period: 'day' | 'night';
  /** 四课结构(上神序列) */
  fourLessons: LiurenBranch[];
  /** 三传结构(初/中/末) */
  threeTransmissions: { initial: LiurenBranch; middle: LiurenBranch; final: LiurenBranch };
  /** 发用(=初传) */
  faYong: LiurenBranch;
  /** 课体(九宗门) */
  lessonType: LessonType;
  /** 贵人(实际取用) */
  nobleman: LiurenBranch;
  /** 天将分布(按地盘支序) */
  generalDistribution: Array<{ branch: LiurenBranch; general: HeavenGeneral | null }>;
  /** Stage 6-J,§29:三传相邻支的确定性五行关系(程序化;LLM 不得自行判断生克) */
  transmissionRelations: Array<{
    from: LiurenBranch;
    to: LiurenBranch;
    fromElement: LiurenElement;
    toElement: LiurenElement;
    relation: LiurenElementRelation;
  }>;
  /** Stage 6-J,§30:四课上下神的确定性五行关系(程序化) */
  lessonRelations: Array<{
    order: number;
    upperBranch: LiurenBranch;
    lowerBranch: LiurenBranch;
    upperElement: LiurenElement;
    lowerElement: LiurenElement;
    relation: LiurenElementRelation;
    direction: 'upper_generates_lower' | 'lower_generates_upper' | 'upper_controls_lower' | 'lower_controls_upper' | 'same' | 'none';
  }>;
  /** Stage 6-K,§30:三传天将(初/中/末传所临天将,由 Calculator 布将确定) */
  transmissionGenerals: Array<{ branch: LiurenBranch; general: HeavenGeneral | null }>;
  /** Stage 6-K,§26-28:三传/四课六亲(相对日干五行;ADR-016) */
  liuqin: {
    dayStemElement: LiurenElement;
    transmissions: Array<{ branch: LiurenBranch; element: LiurenElement; liuqin: LiurenLiuqin }>;
    lessons: Array<{ order: number; upperBranch: LiurenBranch; upperLiuqin: LiurenLiuqin }>;
  };
  /** Stage 6-K,§31:旬空(ADR-016;初/中/末传是否落空) */
  xunkong: {
    xunStart: LiurenBranch;
    voidBranches: [LiurenBranch, LiurenBranch];
    initialVoid: boolean;
    middleVoid: boolean;
    finalVoid: boolean;
  };
  /** featureIds 白名单(§13:Interpretation 只能引用) */
  featureIds: string[];
}

/** 证据项(§16) */
export interface LiurenEvidenceItem {
  ruleId: string;
  featureRef: string;
  content: string;
  sourceRef: string;
  confidence: 'high' | 'medium' | 'low';
  reviewStatus: string;
}

/** 解释分节(§19) */
export interface LiurenInterpretationSection {
  key: string;
  title: string;
  content: string;
  featureIds: string[];
  ruleIds: string[];
  chartRefs: string[];
}

/** 引用 */
export interface LiurenCitationRef {
  ruleId: string;
  source: string;
  title: string;
}

/** Liuren Interpretation(§19/§20;concise/detailed/learning) */
export interface LiurenInterpretation {
  method: 'liuren';
  chartId: string;
  mode: 'concise' | 'standard' | 'deep' | 'detailed' | 'learning';
  summary: LiurenInterpretationSection;
  structure: LiurenInterpretationSection[];
  transmissionsSection: LiurenInterpretationSection;
  generalsSection?: LiurenInterpretationSection;
  limitations: string[];
  /** Stage 6-K,§12/§32/§39:专题小节(按 Topic Contract 的 sections 输出) */
  topicSections?: LiurenInterpretationSection[];
  warnings: string[];
  sources: LiurenCitationRef[];
  metadata: {
    model: string;
    provider: string;
    skillVersion: string;
    knowledgeVersion: string;
    interpretationVersion: string;
    latencyMs: number;
    checks: { consistencyPass: boolean; citationPass: boolean };
  };
}