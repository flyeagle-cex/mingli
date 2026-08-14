/**
 * 统一 FortuneChart Schema(Stage 0 冻结)
 * 所有命理方法都转换为统一外层数据结构,各算法只负责生成 chart 字段。
 */

export type MethodId =
  | 'bazi'
  | 'liuren'
  | 'meihua'
  | 'astrology'
  | 'tarot';

export interface FortuneChartInput {
  /** 出生日期 YYYY-MM-DD(出生信息型方法) */
  birthDate?: string;
  /** 出生时间 HH:mm(出生信息型方法) */
  birthTime?: string;
  /** 出生地点(可选,用于真太阳时/地理坐标) */
  birthPlace?: string;
  /** 性别(仅在算法需要时) */
  gender?: 'male' | 'female' | 'other';
  /** 用户问题(问题驱动型方法) */
  question?: string;
  /** IANA 时区 */
  timezone?: string;
  /** 历法:solar | lunar */
  calendar?: 'solar' | 'lunar';
  /** 方法专属原始输入(扩展) */
  extra?: Record<string, unknown>;
}

export interface FortuneChartEvidence {
  rule: string;
  source?: string;
  confidence?: number;
}

export interface FortuneChart<T = unknown> {
  id: string;
  method: MethodId;
  createdAt: string;

  input: FortuneChartInput;

  /** 历法/时间信息(Time Engine 输出) */
  calendar?: Record<string, unknown>;

  /** 方法专属盘面(核心) */
  chart: T;

  summary?: {
    title?: string;
    keywords?: string[];
  };

  evidence?: FortuneChartEvidence[];

  warnings?: string[];
}
