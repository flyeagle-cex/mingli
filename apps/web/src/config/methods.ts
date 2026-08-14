/**
 * Product Method Configuration — 产品方法配置(单一真源)
 *
 * 本文件是 V1 产品开放方法的唯一事实来源。页面/组件/路由一律从此读取,
 * 禁止在页面中散落硬编码方法名或写 `if (name === "...")` 逻辑。
 *
 * ⚠️ 与 Schema MethodId 的区别(三层概念,见 ADR-009):
 * - @fate-platform/schemas 的 MethodId 是"Schema 支持的方法"(引擎层能力;CR-001 已 APPROVED,
 *   Schema Review Gate 扩展至 8 个,覆盖全部 V1 Active);
 * - 本配置是"V1 产品开放的方法"(产品层入口,6 Active + 7 Coming Soon,ADR-007 单一真源);
 * - "Calculator 已实现"是另一层能力(Stage 3 首个 = bazi),不得与上面两层混用。
 * schemaSupported 仅表示"核心 Schema(MethodId)能合法表达该方法",不代表 Calculator 已实现。
 */

export type ProductMethodStatus = 'active' | 'coming-soon';

export type ProductMethodSide = 'east' | 'west';

export type ProductInputType = 'birth' | 'question';

export interface ProductMethod {
  /** 方法 id */
  id: string;
  /** 路由 slug(用于 /method/[slug]) */
  slug: string;
  /** 正式名称 */
  name: string;
  /** 简短名称(卡片/徽标用) */
  shortName: string;
  /** 所属体系 */
  side: ProductMethodSide;
  /** V1 产品状态 */
  status: ProductMethodStatus;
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
   * 语义 = Schema 表达力,不是 Calculator 能力(Calculator 状态见 METHOD_REGISTRY engine 字段)。
   * CR-001 APPROVED 后全部 V1 Active 均为 true。
   */
  schemaSupported?: boolean;
}

export const EAST_SIDE_LABEL = '东方';
export const WEST_SIDE_LABEL = '西方';

export const METHOD_STATUS_LABEL: Record<ProductMethodStatus, string> = {
  active: '可探索',
  'coming-soon': '探索中',
};

/** V1 产品开放方法(6 个;as const 使 id 集合可在编译期被类型测试断言) */
export const ACTIVE_METHODS = [
  {
    id: 'bazi',
    slug: 'bazi',
    name: '八字',
    shortName: '八字',
    side: 'east',
    status: 'active',
    tagline: '从四柱与五行结构观察个人特征与人生周期。',
    description: '以出生年月日时形成四柱,从五行、十神与人生周期观察个人特征。',
    suitableFor: ['自我认识', '学习', '职业', '关系', '阶段趋势'],
    inputType: 'birth',
    schemaSupported: true,
  },
  {
    id: 'ziwei',
    slug: 'ziwei',
    name: '紫微斗数',
    shortName: '紫微',
    side: 'east',
    status: 'active',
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
    status: 'active',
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
    status: 'active',
    tagline: '通过时间、空间与九宫结构观察当前局势与行动方向。',
    description: '通过时间、空间与九宫结构观察当前局势与行动方向。',
    suitableFor: ['时机', '行动', '选择', '局势判断'],
    inputType: 'question',
    schemaSupported: true,
  },
  {
    id: 'astrology',
    slug: 'astrology',
    name: '西洋占星',
    shortName: '占星',
    side: 'west',
    status: 'active',
    tagline: '通过出生时刻的行星、星座、宫位与相位探索个人特征与人生主题。',
    description: '通过出生时刻的行星、星座、宫位与相位探索个人特征与人生主题。',
    suitableFor: ['自我认识', '情绪', '关系', '学习', '职业', '阶段周期'],
    inputType: 'birth',
    schemaSupported: true,
  },
  {
    id: 'tarot',
    slug: 'tarot',
    name: '塔罗',
    shortName: '塔罗',
    side: 'west',
    status: 'active',
    tagline: '通过牌阵与象征系统,从不同角度观察当前问题与行动选择。',
    description: '通过牌阵与象征系统,从不同角度观察当前问题与行动选择。',
    suitableFor: ['当前困惑', '选择', '关系', '学习', '行动建议'],
    inputType: 'question',
    schemaSupported: true,
  },
] as const satisfies readonly ProductMethod[];

/** Coming Soon 方法(可在大厅展示,不进入 V1 用户 Flow) */
export const COMING_SOON_METHODS = [
  {
    id: 'meihua',
    slug: 'meihua',
    name: '梅花易数',
    shortName: '梅花',
    side: 'east',
    status: 'coming-soon',
    tagline: '以时间或数字起卦,通过卦象与体用观察问题。',
    description: '以时间或数字起卦,通过卦象与体用观察问题。',
    suitableFor: [],
    inputType: 'question',
    schemaSupported: true,
  },
  {
    id: 'liuren',
    slug: 'liuren',
    name: '大六壬',
    shortName: '六壬',
    side: 'east',
    status: 'coming-soon',
    tagline: '古代三式之一,通过天地盘、四课与三传观察时间性问题。',
    description: '古代三式之一,通过天地盘、四课与三传观察时间性问题。',
    suitableFor: [],
    inputType: 'question',
    schemaSupported: true,
  },
  {
    id: 'xiaoliuren',
    slug: 'xiaoliuren',
    name: '小六壬',
    shortName: '小六壬',
    side: 'east',
    status: 'coming-soon',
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
    status: 'coming-soon',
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
    status: 'coming-soon',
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
    status: 'coming-soon',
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
    status: 'coming-soon',
    tagline: '从出生数字与姓名数字观察性格与周期。',
    description: '从出生数字与姓名数字观察性格与周期。',
    suitableFor: [],
    inputType: 'birth',
  },
] as const satisfies readonly ProductMethod[];

/** 全部产品方法(active + coming-soon) */
export const ALL_PRODUCT_METHODS: ProductMethod[] = [
  ...ACTIVE_METHODS,
  ...COMING_SOON_METHODS,
];

/** 按 id 或 slug 查询方法(未找到返回 undefined) */
export function getProductMethod(idOrSlug: string): ProductMethod | undefined {
  return ALL_PRODUCT_METHODS.find(
    (m) => m.id === idOrSlug || m.slug === idOrSlug,
  );
}

/** 按体系查询(active / comingSoon 分组) */
export function getMethodsBySide(side: ProductMethodSide): {
  active: ProductMethod[];
  comingSoon: ProductMethod[];
} {
  return {
    active: ACTIVE_METHODS.filter((m) => m.side === side),
    comingSoon: COMING_SOON_METHODS.filter((m) => m.side === side),
  };
}

/** 是否 V1 Active 方法 */
export function isActiveMethod(idOrSlug: string): boolean {
  return ACTIVE_METHODS.some(
    (m) => m.id === idOrSlug || m.slug === idOrSlug,
  );
}