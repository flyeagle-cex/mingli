/**
 * Chinese Location Resolver v2(Stage 6-J,WP-E,§17-23)
 * 中文城市名 → canonical location(纯程序化,不使用 LLM / 网络 geocoder)。
 * 数据源:china-admin-data.ts(由 scripts/generate-china-admin.mjs 从受控 seed 生成)。
 * 覆盖:中国大陆 31 省级 + 全部地级行政区;别名含短名/省+市组合/英文兼容;
 * 未匹配 → null,绝不静默回退上海(§14/§23)。
 */
import {
  CHINA_ADMIN_LOCATIONS,
  CHINA_ADMIN_STATS,
  type ChinaAdminLocation,
} from './china-admin-data.js';

export type { ChinaAdminLocation };
export { CHINA_ADMIN_LOCATIONS, CHINA_ADMIN_STATS };

export interface ResolvedChineseLocation {
  /** 用户原始输入(trim 后) */
  input: string;
  /** 展示名(中文) */
  displayNameZh: string;
  /** 城市中文名(省级条目 = 自身名称) */
  cityZh: string;
  /** 省份中文名 */
  provinceZh: string;
  countryCode: 'CN';
  /** 行政区层级 */
  level: 'province' | 'prefecture';
  /** 经纬度(仅策展城市提供;Liuren 起课不依赖,§24) */
  latitude?: number;
  longitude?: number;
  /** IANA 时区(中国大陆统一 Asia/Shanghai;§13/§26) */
  timezone: string;
}

export interface ChinaAdminLocationSearchResult {
  id: string;
  nameZh: string;
  provinceZh: string;
  displayName: string;
  level: 'province' | 'prefecture';
  timezone: 'Asia/Shanghai';
}

/**
 * 8 城市策展坐标 Registry(Stage 6-I 遗留;坐标元数据)。
 * 解析逻辑已升级为全国数据集;此处仅保留 8 城市坐标供兼容与展示。
 */
export interface ChineseCityEntry {
  id: string;
  cityZh: string;
  provinceZh: string;
  latitude: number;
  longitude: number;
  timezone: string;
  aliases: readonly string[];
}

export const CHINESE_CITY_REGISTRY: readonly ChineseCityEntry[] = [
  { id: 'cn-shanghai-shanghai', cityZh: '上海市', provinceZh: '上海市', latitude: 31.2304, longitude: 121.4737, timezone: 'Asia/Shanghai', aliases: ['上海', '上海市', 'Shanghai'] },
  { id: 'cn-jiangsu-nanjing', cityZh: '南京市', provinceZh: '江苏省', latitude: 32.0603, longitude: 118.7969, timezone: 'Asia/Shanghai', aliases: ['南京', '南京市', '江苏南京', '江苏省南京市', 'Nanjing'] },
  { id: 'cn-beijing-beijing', cityZh: '北京市', provinceZh: '北京市', latitude: 39.9042, longitude: 116.4074, timezone: 'Asia/Shanghai', aliases: ['北京', '北京市', 'Beijing'] },
  { id: 'cn-guangdong-guangzhou', cityZh: '广州市', provinceZh: '广东省', latitude: 23.1291, longitude: 113.2644, timezone: 'Asia/Shanghai', aliases: ['广州', '广州市', '广东广州', '广东省广州市', 'Guangzhou'] },
  { id: 'cn-sichuan-chengdu', cityZh: '成都市', provinceZh: '四川省', latitude: 30.5728, longitude: 104.0668, timezone: 'Asia/Shanghai', aliases: ['成都', '成都市', '四川成都', '四川省成都市', 'Chengdu'] },
  { id: 'cn-yunnan-kunming', cityZh: '昆明市', provinceZh: '云南省', latitude: 25.0389, longitude: 102.7183, timezone: 'Asia/Shanghai', aliases: ['昆明', '昆明市', '云南昆明', '云南省昆明市', 'Kunming'] },
  { id: 'cn-zhejiang-hangzhou', cityZh: '杭州市', provinceZh: '浙江省', latitude: 30.2741, longitude: 120.1551, timezone: 'Asia/Shanghai', aliases: ['杭州', '杭州市', '浙江杭州', '浙江省杭州市', 'Hangzhou'] },
  { id: 'cn-shaanxi-xian', cityZh: '西安市', provinceZh: '陕西省', latitude: 34.3416, longitude: 108.9398, timezone: 'Asia/Shanghai', aliases: ['西安', '西安市', '陕西西安', '陕西省西安市', "Xi'an", 'Xian'] },
];

function normalizeKey(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toLowerCase();
}

/** 别名索引:key → location(先到先得:省级别名先注册;地级 full 名优先于组合别名) */
const ALIAS_INDEX: ReadonlyMap<string, ChinaAdminLocation> = (() => {
  const map = new Map<string, ChinaAdminLocation>();
  // 地级条目先注册(组合别名覆盖更精确),再注册省级
  const prefectures = CHINA_ADMIN_LOCATIONS.filter((l) => l.level === 'prefecture');
  const provinces = CHINA_ADMIN_LOCATIONS.filter((l) => l.level === 'province');
  for (const entry of [...prefectures, ...provinces]) {
    for (const alias of entry.aliases) {
      const key = normalizeKey(alias);
      if (!map.has(key)) map.set(key, entry);
    }
  }
  return map;
})();

/**
 * 解析中文(或英文兼容)城市/省名 → canonical location(§23)。
 * 例:南京/南京市/江苏南京/江苏省南京市 → 同一 南京市;不存在城市 → null(不回退上海)。
 */
export function resolveChineseLocation(rawInput: string): ResolvedChineseLocation | null {
  if (typeof rawInput !== 'string' || rawInput.trim().length === 0) return null;
  const entry = ALIAS_INDEX.get(normalizeKey(rawInput));
  if (!entry) return null;
  return {
    input: rawInput.trim(),
    displayNameZh: entry.nameZh,
    cityZh: entry.nameZh,
    provinceZh: entry.provinceZh,
    countryCode: 'CN',
    level: entry.level,
    ...(typeof entry.latitude === 'number' && typeof entry.longitude === 'number'
      ? { latitude: entry.latitude, longitude: entry.longitude }
      : {}),
    timezone: entry.timezone,
  };
}

/** 是否受支持的中国行政区(含英文兼容别名) */
export function isSupportedChineseCity(rawInput: string): boolean {
  return resolveChineseLocation(rawInput) !== null;
}

/** 策展坐标(仅 8 城市;未策展返回 undefined) */
export function curatedCoordinatesOf(rawInput: string): { latitude: number; longitude: number } | undefined {
  const r = resolveChineseLocation(rawInput);
  if (!r || typeof r.latitude !== 'number' || typeof r.longitude !== 'number') return undefined;
  return { latitude: r.latitude, longitude: r.longitude };
}

/**
 * 中文名称/别名搜索(§20/§43):输入「南」→ 南京市/南通市/南昌市/南宁市/南阳市…
 * 排序:全名前缀 > 短名前缀 > 包含;数量 limit(默认 8)。
 */
export function searchChinaLocations(query: string, limit = 8): ChinaAdminLocationSearchResult[] {
  const q = normalizeKey(query);
  if (!q) return [];
  const results: Array<{ score: number; entry: ChinaAdminLocation }> = [];
  for (const entry of CHINA_ADMIN_LOCATIONS) {
    const nameKey = normalizeKey(entry.nameZh);
    let score = 0;
    if (nameKey.startsWith(q)) score = 100;
    else if (entry.aliases.some((a) => normalizeKey(a).startsWith(q))) score = 80;
    else if (nameKey.includes(q)) score = 40;
    else if (entry.aliases.some((a) => normalizeKey(a).includes(q))) score = 20;
    if (score > 0) results.push({ score, entry });
  }
  results.sort((a, b) => b.score - a.score || a.entry.nameZh.localeCompare(b.entry.nameZh, 'zh-CN'));
  return results.slice(0, limit).map((r) => ({
    id: r.entry.id,
    nameZh: r.entry.nameZh,
    provinceZh: r.entry.provinceZh,
    displayName: r.entry.provinceZh === r.entry.nameZh ? r.entry.nameZh : r.entry.nameZh + ' · ' + r.entry.provinceZh,
    level: r.entry.level,
    timezone: r.entry.timezone,
  }));
}
