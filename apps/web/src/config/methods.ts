/**
 * Product Method Configuration — 产品方法配置(单一真源)

 * 本文件是 V1 产品开放方法的唯一事实来源。页面/组件/路由一律从此读取,
 * 禁止在页面中散落硬编码方法名或写 `if (name === "...")` 逻辑。

 * ⚠️ 与 Schema MethodId 的区别(三层概念,见 ADR-009):
 * - @fate-platform/schemas 的 MethodId 是"Schema 支持的方法"(引擎层能力);
 * - 本配置是"V1 产品公开的方法"(产品层入口);
 * - "Calculator 已实现"是另一层能力(MethodRuntime registry)。

 * Stage 6-H 修订:status 语义升级为 MethodPublicStatus(production/beta/coming-soon/hidden),
 * 与 MethodRuntime/API 一致性由 scripts/verify-method-exposure.mjs 自动 Gate 保证(§WP-B)。
 */

export type MethodPublicStatus = 'production' | 'beta' | 'coming-soon' | 'hidden';

export type ProductMethodSide = 'east' | 'west';

export type ProductInputType = 'birth' | 'question';

export interface ProductMethod {
  /** 方法 id(与 Schema MethodId / MethodRuntime methodId 一致) */
  id: string;
  /** 路由 slug(用于 /method/[slug]) */
  slug: string;
  /** 正式名称 */
  name: string;
  /** 简短名称(卡片/徽标用) */
  shortName: string;
  /** 所属体系 */
  side: ProductMethodSide;
  /** 公开状态(§8:production/beta/coming-soon/hidden) */
  publicStatus: MethodPublicStatus;
  /** 一句话定位 */
  tagline: string;
  /** 详细描述 */
  description: string;
  /** 适合探索的领域 */
  suitableFor: readonly string[];
  /** 输入类型 */
  inputType: ProductInputType;
  /**
   * 核心 Schema(MethodId)能否合法表达该方法。
   * 语义 = Schema 表达力,不是 Calculator 能力。
   */
  schemaSupported?: boolean;
  /** CTA 文案(production/beta 必填;§27) */
  ctaLabel?: string;
  /**
   * Stage 8-F 展示元数据(纯 presentation,不改任何计算/知识语义):
   * - inputLabel:卡片上的输入要求一句话(§31);
   * - resultContains:结果主要包含什么(§31);
   * - suggestedQuestions:解读完成后展示的追问模板(§73;只是问题模板,不给结论)。
   */
  inputLabel?: string;
  resultContains?: readonly string[];
  suggestedQuestions?: readonly string[];
}

export const EAST_SIDE_LABEL = '东方';
export const WEST_SIDE_LABEL = '西方';

export const METHOD_STATUS_LABEL: Record<MethodPublicStatus, string> = {
  production: '立即体验',
  beta: 'Beta 可体验',
  'coming-soon': '功能探索中',
  hidden: '',
};

/**
 * V1 公开 production 方法(Stage 6 五 MVP;§38)
 * East:Bazi / Liuren / Meihua;West:Astrology / Tarot。
 */
export const PRODUCTION_METHODS = [
  {
    id: 'bazi',
    slug: 'bazi',
    name: '八字',
    shortName: '八字',
    side: 'east',
    publicStatus: 'production',
    tagline: '从四柱与五行结构观察个人特征与人生周期。',
    description: '以出生年月日时形成四柱,从五行、十神与人生周期观察个人特征。',
    suitableFor: ['自我认识', '学习', '职业', '关系', '阶段趋势'],
    inputType: 'birth',
    schemaSupported: true,
    ctaLabel: '开始排盘',
    inputLabel: '出生日期、时间与时区',
    resultContains: ['四柱干支', '五行分布', '十神关系', '月令与季节', '大运结构'],
    suggestedQuestions: ['刚才提到的十神是什么意思?', '我的日主在季节中的状态如何?', '能结合大运说说阶段趋势吗?', '为什么你会得出这个结论?'],
  },
  {
    id: 'liuren',
    slug: 'liuren',
    name: '大六壬',
    shortName: '六壬',
    side: 'east',
    publicStatus: 'production',
    tagline: '古代三式之一,通过天地盘、四课与三传观察时间性问题。',
    description: '以提问时刻起课,通过天地盘、四课、三传与传统框架观察问题结构。',
    suitableFor: ['时机', '局势判断', '阶段趋势', '选择'],
    inputType: 'question',
    schemaSupported: true,
    ctaLabel: '开始起课',
    inputLabel: '一个想探索的问题(可选)',
    resultContains: ['天地盘结构', '四课', '三传', '课体', '空亡信息'],
    suggestedQuestions: ['三传是什么意思?', '课体说明了什么?', '对当前的问题,传统框架会建议观察什么?', '为什么你会得出这个结论?'],
  },
  {
    id: 'meihua',
    slug: 'meihua',
    name: '梅花易数',
    shortName: '梅花',
    side: 'east',
    publicStatus: 'production',
    tagline: '以时间或数字起卦,通过卦象与体用观察问题。',
    description: '以数字或时间起卦,通过本卦、动爻、变卦与体用生克观察问题。',
    suitableFor: ['当前选择', '状态判断', '事件趋势', '文化学习'],
    inputType: 'question',
    schemaSupported: true,
    ctaLabel: '开始起卦',
    inputLabel: '一个想探索的问题(可选)',
    resultContains: ['本卦', '互卦', '变卦', '动爻', '体用关系'],
    suggestedQuestions: ['本卦、互卦、变卦分别代表什么?', '动爻在这里说明什么?', '体用生克如何理解?', '为什么你会得出这个结论?'],
  },
  {
    id: 'astrology',
    slug: 'astrology',
    name: '西洋占星',
    shortName: '占星',
    side: 'west',
    publicStatus: 'production',
    tagline: '通过出生时刻的行星、星座、宫位与相位探索个人特征与人生主题。',
    description: '通过出生时刻的行星、星座、宫位与相位探索个人特征与人生主题。',
    suitableFor: ['自我认识', '情绪', '关系', '学习', '职业', '阶段周期'],
    inputType: 'birth',
    schemaSupported: true,
    ctaLabel: '生成星盘',
    inputLabel: '出生日期、时间与时区',
    resultContains: ['星盘轮图', '行星落座', '宫位分布', '主要相位', '上升星座'],
    suggestedQuestions: ['上升星座代表什么?', '我的主要相位说明了什么?', '哪些宫位比较突出?', '为什么你会得出这个结论?'],
  },
  {
    id: 'tarot',
    slug: 'tarot',
    name: '塔罗',
    shortName: '塔罗',
    side: 'west',
    publicStatus: 'production',
    tagline: '通过牌阵与象征系统,从不同角度观察当前问题与行动选择。',
    description: '通过牌阵与象征系统,从不同角度观察当前问题与行动选择。',
    suitableFor: ['当前困惑', '选择', '关系', '学习', '行动建议'],
    inputType: 'question',
    schemaSupported: true,
    ctaLabel: '开始抽牌',
    inputLabel: '一个想探索的问题',
    resultContains: ['抽出的牌面', '牌位含义', '正逆位(如支持)', '结合问题的解读'],
    suggestedQuestions: ['这张牌在当前位置代表什么?', '牌与牌之间如何互相影响?', '结合我的问题,牌阵整体想表达什么?', '为什么你会得出这个结论?'],
  },
] as const satisfies readonly ProductMethod[];

/**
 * Coming Soon / Hidden 方法(未实现 Calculator;不得假装可用,§3/§37)
 * 注:ziwei/liuyao/qimen 历史上标记 active 但从未有 runtime —— Stage 6-H 修正为 coming-soon,
 * 由 verify-method-exposure Gate 防止再次漂移。
 */
export const COMING_SOON_METHODS = [
  {
    id: 'ziwei',
    slug: 'ziwei',
    name: '紫微斗数',
    shortName: '紫微',
    side: 'east',
    publicStatus: 'coming-soon',
    tagline: '通过十二宫与星曜体系,从不同人生领域观察个人特征与阶段变化。',
    description: '通过十二宫与星曜体系,从不同人生领域观察个人特征与阶段变化。',
    suitableFor: ['综合画像', '学业事业', '人际关系', '阶段变化'],
    inputType: 'birth',
    schemaSupported: true,
  },
  {
    id: 'liuyao',
    slug: 'liuyao',
    name: '六爻',
    shortName: '六爻',
    side: 'east',
    publicStatus: 'coming-soon',
    tagline: '围绕一个具体问题起卦,更适合分析明确情境中的变化与选择。',
    description: '围绕一个具体问题起卦,更适合分析明确情境中的变化与选择。',
    suitableFor: ['选择', '学习', '关系', '事件趋势'],
    inputType: 'question',
    schemaSupported: true,
  },
  {
    id: 'qimen',
    slug: 'qimen',
    name: '奇门遁甲',
    shortName: '奇门',
    side: 'east',
    publicStatus: 'coming-soon',
    tagline: '通过时间、空间与九宫结构观察当前局势与行动方向。',
    description: '通过时间、空间与九宫结构观察当前局势与行动方向。',
    suitableFor: ['时机', '行动', '选择', '局势判断'],
    inputType: 'question',
    schemaSupported: true,
  },
  {
    id: 'xiaoliuren',
    slug: 'xiaoliuren',
    name: '小六壬',
    shortName: '小六壬',
    side: 'east',
    publicStatus: 'coming-soon',
    tagline: '以月日时掌诀快速推演,观察当下状态。',
    description: '以月日时掌诀快速推演,观察当下状态。',
    suitableFor: [],
    inputType: 'question',
  },
  {
    id: 'taiyi',
    slug: 'taiyi',
    name: '太乙',
    shortName: '太乙',
    side: 'east',
    publicStatus: 'coming-soon',
    tagline: '古代三式之一,以数理推演观察格局与趋势。',
    description: '古代三式之一,以数理推演观察格局与趋势。',
    suitableFor: [],
    inputType: 'question',
  },
  {
    id: 'qizheng',
    slug: 'qizheng',
    name: '七政四余',
    shortName: '七政',
    side: 'east',
    publicStatus: 'coming-soon',
    tagline: '以七政星曜与四余观察天文视角下的人生周期。',
    description: '以七政星曜与四余观察天文视角下的人生周期。',
    suitableFor: [],
    inputType: 'birth',
  },
  {
    id: 'lenormand',
    slug: 'lenormand',
    name: '雷诺曼',
    shortName: '雷诺曼',
    side: 'west',
    publicStatus: 'coming-soon',
    tagline: '以 36 张牌与牌阵观察具体事件的细节脉络。',
    description: '以 36 张牌与牌阵观察具体事件的细节脉络。',
    suitableFor: [],
    inputType: 'question',
  },
  {
    id: 'numerology',
    slug: 'numerology',
    name: '数字命理',
    shortName: '数字',
    side: 'west',
    publicStatus: 'coming-soon',
    tagline: '从出生数字与姓名数字观察性格与周期。',
    description: '从出生数字与姓名数字观察性格与周期。',
    suitableFor: [],
    inputType: 'birth',
  },
] as const satisfies readonly ProductMethod[];

/** 全部产品方法(production + coming-soon) */
export const ALL_PRODUCT_METHODS: ProductMethod[] = [
  ...PRODUCTION_METHODS,
  ...COMING_SOON_METHODS,
];

/** 向后兼容别名(历史导入 ACTIVE_METHODS) */
export const ACTIVE_METHODS: readonly ProductMethod[] = PRODUCTION_METHODS;

/** 按 id 或 slug 查询方法(未找到返回 undefined) */
export function getProductMethod(idOrSlug: string): ProductMethod | undefined {
  return ALL_PRODUCT_METHODS.find(
    (m) => m.id === idOrSlug || m.slug === idOrSlug,
  );
}

/** 按体系查询(production / comingSoon 分组) */
export function getMethodsBySide(side: ProductMethodSide): {
  active: ProductMethod[];
  comingSoon: ProductMethod[];
} {
  return {
    active: PRODUCTION_METHODS.filter((m) => m.side === side),
    comingSoon: COMING_SOON_METHODS.filter((m) => m.side === side),
  };
}

/** 是否 production/beta(可真实使用) */
export function isActiveMethod(idOrSlug: string): boolean {
  return PRODUCTION_METHODS.some(
    (m) => m.id === idOrSlug || m.slug === idOrSlug,
  );
}

/** 是否 production(§8) */
export function isProductionMethod(idOrSlug: string): boolean {
  return PRODUCTION_METHODS.some(
    (m) => m.id === idOrSlug || m.slug === idOrSlug,
  );
}