#!/usr/bin/env node
/**
 * generate-china-admin.mjs(Stage 6-J,WP-E,§18/§22)
 * 由受控维护的种子数据(china-admin-seed.ts)生成 china-admin-data.ts:
 * - 别名展开(短名/省+市组合/英文),全局去重;
 * - 输出统计(provinceCount/prefectureCount/aliasCount);
 * 生成结果提交入库(resolver 消费生成文件);数据更新后可重新运行本脚本审计。
 * 用法:npm run build -w @fate-platform/method-core && node scripts/generate-china-admin.mjs
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const seedPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'method-core', 'src', 'location', 'china-admin-seed.ts');
const seedSrc = readFileSync(seedPath, 'utf8');
const m = /export const CHINA_ADMIN_SEED[^=]*=\s*(\[[\s\S]*?\n\]);/.exec(seedSrc);
if (!m) {
  console.error('无法从 china-admin-seed.ts 解析 CHINA_ADMIN_SEED');
  process.exit(1);
}
/** 与 seed 中 P() 构造器同构的纯 JS 实现(seed 内联 P 定义仅为类型标注) */
function P(nameZh, prefectures) {
  const out = [{ nameZh, level: 'province' }];
  for (const item of prefectures) {
    if (typeof item === 'string') out.push({ nameZh: item, level: 'prefecture', provinceZh: nameZh });
    else out.push({ nameZh: item.n, level: 'prefecture', provinceZh: nameZh, shortNameZh: item.s, english: item.e, latitude: item.latitude, longitude: item.longitude });
  }
  return out;
}
const seed = new Function('P', 'return ' + m[1])(P);
if (!Array.isArray(seed) || seed.length < 300) {
  console.error('CHINA_ADMIN_SEED 解析失败(条目过少)');
  process.exit(1);
}

const ETHNIC = '(藏族|回族|苗族|壮族|傣族|彝族|哈尼族|白族|傈僳族|布依族|侗族|土家族|蒙古族|朝鲜族|柯尔克孜族|哈萨克族|羌族|景颇族|黎族|纳西族|拉祜族|佤族|瑶族|畲族|东乡族|保安族|撒拉族|土族|裕固族|达斡尔族|鄂温克族|鄂伦春族|满族|锡伯族|仫佬族|毛南族|京族|水族|仡佬族|普米族|怒族|德昂族|布朗族|独龙族|基诺族|门巴族|珞巴族|赫哲族|俄罗斯族|塔吉克族|塔塔尔族|乌孜别克族)';
const AUTONOMOUS_RE = new RegExp(ETHNIC + '*自治州$');

function shortNameOf(e) {
  if (e.shortNameZh) return e.shortNameZh;
  let n = e.nameZh;
  n = n.replace(AUTONOMOUS_RE, '');
  n = n.replace(/(市|地区|盟)$/, '');
  return n || e.nameZh;
}
function provinceShortOf(nameZh) {
  return nameZh.replace(/维吾尔自治区$|壮族自治区$|回族自治区$/, '自治区')
    .replace(/自治区$|特别行政区$/, '').replace(/(省|市)$/, '');
}

const aliasesOf = (e, provinceFull) => {
  const set = new Set();
  const add = (a) => { if (a && a.length >= 2) set.add(a); };
  if (e.level === 'province') {
    add(e.nameZh);
    add(provinceShortOf(e.nameZh));
    for (const en of e.english ?? []) add(en);
  } else {
    const full = e.nameZh;
    const short = shortNameOf(e);
    const pShort = provinceShortOf(provinceFull);
    // 直辖市(北京/天津/上海/重庆)地级条目与省级同名:中文别名由省级条目持有;
    // 英文别名(Shanghai 等)保留在地级条目,避免重复映射且不丢兼容
    if (full === provinceFull) return [...(e.english ?? [])];
    add(full);
    if (short !== pShort) {
      add(short);
      add(pShort + short);
      add(pShort + full);
      add(provinceFull + short);
    }
    add(provinceFull + full);
    for (const en of e.english ?? []) add(en);
  }
  return [...set];
};

const locations = [];
const aliasOwner = new Map();
let aliasCount = 0;
for (const e of seed) {
  const provinceZh = e.level === 'province' ? e.nameZh : e.provinceZh;
  const entry = {
    id: 'cn-' + e.level + '-' + e.nameZh,
    nameZh: e.nameZh,
    level: e.level,
    provinceZh,
    timezone: 'Asia/Shanghai',
    aliases: aliasesOf(e, provinceZh),
  };
  if (typeof e.latitude === 'number' && typeof e.longitude === 'number') {
    entry.latitude = e.latitude;
    entry.longitude = e.longitude;
  }
  for (const a of entry.aliases) {
    if (!aliasOwner.has(a)) { aliasOwner.set(a, entry.id); aliasCount++; }
  }
  locations.push(entry);
}

const stats = {
  provinceCount: locations.filter((l) => l.level === 'province').length,
  prefectureCount: locations.filter((l) => l.level === 'prefecture').length,
  countyCount: 0,
  aliasCount,
};

const header = [
  '/**',
  ' * China Administrative Location Dataset(Stage 6-J,WP-E)',
  ' * ⚠️ 生成文件 —— 由 scripts/generate-china-admin.mjs 从 china-admin-seed.ts 受控生成;',
  ' *    请勿手工编辑本文件;数据更新请改 seed 后重新运行生成脚本。',
  ' * 覆盖:中国大陆 31 省级 + 全部地级行政区(地级市/自治州/地区/盟);不含港澳台/区县(§57)。',
  ' * 坐标:仅 8 个策展城市(Liuren 起课不依赖经纬度,§24)。',
  ' */',
  '',
  'export interface ChinaAdminLocation {',
  "  id: string;",
  '  nameZh: string;',
  "  level: 'province' | 'prefecture';",
  '  provinceZh: string;',
  '  latitude?: number;',
  '  longitude?: number;',
  "  timezone: 'Asia/Shanghai';",
  '  aliases: string[];',
  '}',
  '',
  'export const CHINA_ADMIN_LOCATIONS: readonly ChinaAdminLocation[] = [',
];
const rows = locations.map((l) => {
  const lat = typeof l.latitude === 'number' ? 'latitude: ' + l.latitude + ', longitude: ' + l.longitude + ', ' : '';
  return "  { id: '" + l.id + "', nameZh: '" + l.nameZh + "', level: '" + l.level + "', provinceZh: '" + l.provinceZh + "', " + lat + "timezone: 'Asia/Shanghai', aliases: " + JSON.stringify(l.aliases) + ' },';
});
const footer = [
  '];',
  '',
  'export const CHINA_ADMIN_STATS = ' + JSON.stringify(stats, null, 2) + ';',
  '',
];
const out = header.join('\n') + '\n' + rows.join('\n') + '\n' + footer.join('\n');
const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'method-core', 'src', 'location', 'china-admin-data.ts');
writeFileSync(target, out, 'utf8');
console.log('generated: packages/method-core/src/location/china-admin-data.ts');
console.log('stats:', JSON.stringify(stats));
console.log('entries:', locations.length);
