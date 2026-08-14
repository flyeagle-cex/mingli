/**
 * 统一 FortuneChart Schema(Stage 0 冻结;Schema Review Gate 修订)
 * 所有命理方法都转换为统一外层数据结构,各算法只负责生成 chart 字段。
 *
 * 修订记录:
 * - 2026-08-14 Schema Review Gate:MethodId 扩展 ziwei/liuyao/qimen(CR-001 APPROVED);
 *   新增 SCHEMA_METHOD_IDS 运行时全集;FortuneChartInput 新增 useTrueSolarTime(默认 false)。
 *   历史成员 liuren/meihua 保留(Schema 支持 ≠ 产品 Active,见 ADR-009)。
 */

export type MethodId =
  // V1 产品 Active(与 apps/web/src/config/methods.ts 一致,ADR-007)
  | 'bazi'
  | 'ziwei'
  | 'liuyao'
  | 'qimen'
  | 'astrology'
  | 'tarot'
  // Schema 支持的历史方法(产品状态:coming-soon;不得删除)
  | 'liuren'
  | 'meihua';

/**
 * Schema 支持的方法全集(运行时校验用)。
 * 注意:Schema supported methods ≠ V1 Product active methods(见 ADR-009);
 * 产品开放状态以 apps/web/src/config/methods.ts 为唯一真源。
 */
export const SCHEMA_METHOD_IDS = [
  'bazi',
  'ziwei',
  'liuyao',
  'qimen',
  'astrology',
  'tarot',
  'liuren',
  'meihua',
] as const satisfies readonly MethodId[];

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
  /**
   * 是否使用真太阳时(仅出生信息型方法)。
   * Stage 3 V1 契约:默认 false(钟表时间);true 暂未实现时,
   * Calculator 必须返回 warning / unsupported,禁止 UI 显示已启用而引擎静默忽略。
   */
  useTrueSolarTime?: boolean;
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