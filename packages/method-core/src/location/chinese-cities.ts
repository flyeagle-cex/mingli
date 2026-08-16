/**
 * Chinese Location Resolver(Stage 6-I,WP-C,§15-17)
 * 中文城市名 → canonical location(纯程序化解析,绝不使用 LLM)。
 *
 * 设计原则:
 * - 中文 = first-class:南京/南京市/江苏南京/江苏省南京市 等别名直接命中;
 * - 英文 = optional compatibility:Nanjing(不要求用户输入英文);
 * - timezone:中国大陆已支持城市统一 Asia/Shanghai(§13/§26:IANA 时区名
 *   是中国大陆标准民用时区标识,不等于城市限制);
 * - 未匹配 → null:调用方必须显式报错(LOCATION_NOT_FOUND),严禁静默回退上海(§14);
 * - 数据来源:各市主城区常用经纬度(公开地理常识数据,MVP 覆盖 8 个主要城市)。
 */

export interface ResolvedChineseLocation {
  /** 用户原始输入(trim 后) */
  input: string;
  /** 展示名(中文) */
  displayNameZh: string;
  /** 城市中文名(含"市"后缀) */
  cityZh: string;
  /** 省份中文名 */
  provinceZh: string;
  countryCode: 'CN';
  latitude: number;
  longitude: number;
  /** IANA 时区(中国大陆统一 Asia/Shanghai) */
  timezone: string;
}

export interface ChineseCityEntry {
  /** 稳定 city id(cn-<province>-<city>) */
  id: string;
  cityZh: string;
  provinceZh: string;
  latitude: number;
  longitude: number;
  timezone: string;
  aliases: readonly string[];
}

/** MVP 中文城市 Registry(§17/§23;不支持全国县区属已知 Warning,§57) */
export const CHINESE_CITY_REGISTRY: readonly ChineseCityEntry[] = [
  {
    id: 'cn-shanghai-shanghai',
    cityZh: '上海市',
    provinceZh: '上海市',
    latitude: 31.2304,
    longitude: 121.4737,
    timezone: 'Asia/Shanghai',
    aliases: ['上海', '上海市', 'Shanghai'],
  },
  {
    id: 'cn-jiangsu-nanjing',
    cityZh: '南京市',
    provinceZh: '江苏省',
    latitude: 32.0603,
    longitude: 118.7969,
    timezone: 'Asia/Shanghai',
    aliases: ['南京', '南京市', '江苏南京', '江苏省南京市', 'Nanjing'],
  },
  {
    id: 'cn-beijing-beijing',
    cityZh: '北京市',
    provinceZh: '北京市',
    latitude: 39.9042,
    longitude: 116.4074,
    timezone: 'Asia/Shanghai',
    aliases: ['北京', '北京市', 'Beijing'],
  },
  {
    id: 'cn-guangdong-guangzhou',
    cityZh: '广州市',
    provinceZh: '广东省',
    latitude: 23.1291,
    longitude: 113.2644,
    timezone: 'Asia/Shanghai',
    aliases: ['广州', '广州市', '广东广州', '广东省广州市', 'Guangzhou'],
  },
  {
    id: 'cn-sichuan-chengdu',
    cityZh: '成都市',
    provinceZh: '四川省',
    latitude: 30.5728,
    longitude: 104.0668,
    timezone: 'Asia/Shanghai',
    aliases: ['成都', '成都市', '四川成都', '四川省成都市', 'Chengdu'],
  },
  {
    id: 'cn-yunnan-kunming',
    cityZh: '昆明市',
    provinceZh: '云南省',
    latitude: 25.0389,
    longitude: 102.7183,
    timezone: 'Asia/Shanghai',
    aliases: ['昆明', '昆明市', '云南昆明', '云南省昆明市', 'Kunming'],
  },
  {
    id: 'cn-zhejiang-hangzhou',
    cityZh: '杭州市',
    provinceZh: '浙江省',
    latitude: 30.2741,
    longitude: 120.1551,
    timezone: 'Asia/Shanghai',
    aliases: ['杭州', '杭州市', '浙江杭州', '浙江省杭州市', 'Hangzhou'],
  },
  {
    id: 'cn-shaanxi-xian',
    cityZh: '西安市',
    provinceZh: '陕西省',
    latitude: 34.3416,
    longitude: 108.9398,
    timezone: 'Asia/Shanghai',
    aliases: ['西安', '西安市', '陕西西安', '陕西省西安市', "Xi'an", 'Xian'],
  },
];

function normalizeKey(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toLowerCase();
}

/** 别名索引(构建一次;英文别名不区分大小写) */
const ALIAS_INDEX: ReadonlyMap<string, ChineseCityEntry> = (() => {
  const map = new Map<string, ChineseCityEntry>();
  for (const entry of CHINESE_CITY_REGISTRY) {
    for (const alias of entry.aliases) {
      const key = normalizeKey(alias);
      if (!map.has(key)) map.set(key, entry);
    }
  }
  return map;
})();

/**
 * 解析中文(或英文兼容)城市名 → canonical location。
 * 未匹配返回 null;绝不静默回退上海或任何城市。
 */
export function resolveChineseLocation(rawInput: string): ResolvedChineseLocation | null {
  if (typeof rawInput !== 'string' || rawInput.trim().length === 0) return null;
  const entry = ALIAS_INDEX.get(normalizeKey(rawInput));
  if (!entry) return null;
  return {
    input: rawInput.trim(),
    displayNameZh: entry.cityZh,
    cityZh: entry.cityZh,
    provinceZh: entry.provinceZh,
    countryCode: 'CN',
    latitude: entry.latitude,
    longitude: entry.longitude,
    timezone: entry.timezone,
  };
}

/** 是否受支持的中文城市(含英文兼容别名) */
export function isSupportedChineseCity(rawInput: string): boolean {
  return resolveChineseLocation(rawInput) !== null;
}
