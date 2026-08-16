/**
 * verify-china-location.mjs(Stage 6-J,WP-E,§17-23/§40-42/§56-57)
 * - 全国行政区数据集覆盖统计(31 省级 + 全部地级行政区);
 * - 省会/直辖市矩阵(§40)、普通地级市矩阵(§41)、别名矩阵(§42);
 * - 搜索(§20/§43);无上海静默回退(§23)。
 * 用法:node scripts/verify-china-location.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const { CHINA_ADMIN_LOCATIONS, CHINA_ADMIN_STATS, resolveChineseLocation, searchChinaLocations } = mc;

console.log('=== §56:覆盖统计(真实 dataset) ===');
console.log('  stats:', JSON.stringify(CHINA_ADMIN_STATS));
await check('省级 ≥ 31(大陆全覆盖)', () => {
  assert.ok(CHINA_ADMIN_STATS.provinceCount >= 31, 'provinceCount');
});
await check('地级行政区 ≥ 330(全部地级市/自治州/地区/盟)', () => {
  assert.ok(CHINA_ADMIN_STATS.prefectureCount >= 330, 'prefectureCount');
});
await check('别名 ≥ 1500', () => {
  assert.ok(CHINA_ADMIN_STATS.aliasCount >= 1500, 'aliasCount');
});
await check('全部条目 timezone = Asia/Shanghai(§26)', () => {
  for (const l of CHINA_ADMIN_LOCATIONS) assert.equal(l.timezone, 'Asia/Shanghai', l.nameZh);
});
await check('全部条目别名唯一(无重复映射)', () => {
  const seen = new Map();
  for (const l of CHINA_ADMIN_LOCATIONS) for (const a of l.aliases) {
    if (seen.has(a)) assert.fail('别名重复: ' + a + ' in ' + seen.get(a) + '/' + l.nameZh);
    seen.set(a, l.id);
  }
});

console.log('=== §40:省会/直辖市矩阵 ===');
const CAPITALS = ['北京', '上海', '天津', '重庆', '南京', '杭州', '合肥', '福州', '南昌', '济南', '郑州', '武汉', '长沙', '广州', '海口', '成都', '贵阳', '昆明', '西安', '兰州', '西宁', '呼和浩特', '南宁', '拉萨', '银川', '乌鲁木齐', '长春', '哈尔滨', '沈阳', '石家庄', '太原'];
for (const c of CAPITALS) {
  await check('省会 ' + c + ' → canonical', () => {
    const r = resolveChineseLocation(c);
    assert.ok(r, c + ' 必须解析成功');
    assert.equal(r.timezone, 'Asia/Shanghai');
    assert.ok(r.cityZh.length >= 2);
  });
}
console.log('=== §41:普通地级市/自治州矩阵 ===');
for (const c of ['苏州', '无锡', '徐州', '扬州', '洛阳', '青岛', '厦门', '深圳', '珠海', '大理', '桂林', '绵阳', '丽江', '三亚', '延安', '遵义']) {
  await check('地级市 ' + c, () => {
    const r = resolveChineseLocation(c);
    assert.ok(r, c + ' 必须解析成功');
    assert.equal(r.timezone, 'Asia/Shanghai');
  });
}
console.log('=== §42:别名归一(同一 canonical) ===');
const ALIAS_GROUPS = [
  ['南京', '南京市', '江苏南京', '江苏省南京市'],
  ['广州', '广州市', '广东广州', '广东省广州市'],
  ['昆明', '昆明市', '云南昆明', '云南省昆明市'],
  ['成都', '成都市', '四川成都', '四川省成都市'],
];
for (const group of ALIAS_GROUPS) {
  await check('别名组 ' + group[0] + ' 归一一致', () => {
    const first = resolveChineseLocation(group[0]);
    for (const a of group.slice(1)) {
      const r = resolveChineseLocation(a);
      assert.ok(r, a);
      assert.equal(r.id ?? r.cityZh, first.id ?? first.cityZh, a + ' != ' + group[0]);
    }
  });
}
console.log('=== §20/§43:搜索 ===');
await check("search '南' → 含 南京市/南通市/南昌市/南宁市/南阳市", () => {
  const r = searchChinaLocations('南', 12);
  const names = r.map((x) => x.nameZh);
  for (const want of ['南京市', '南通市', '南昌市', '南宁市', '南阳市']) assert.ok(names.includes(want), JSON.stringify(names));
});
await check("search '苏' → 含 苏州市/江苏省", () => {
  const r = searchChinaLocations('苏', 10);
  const names = r.map((x) => x.nameZh);
  assert.ok(names.includes('苏州市'), JSON.stringify(names));
  assert.ok(names.includes('江苏省'), JSON.stringify(names));
});
await check("search '大理' → 大理白族自治州", () => {
  const r = searchChinaLocations('大理', 5);
  assert.ok(r.some((x) => x.nameZh === '大理白族自治州'), JSON.stringify(r));
});

console.log('=== §23:无上海静默回退 ===');
for (const bad of ['测试不存在城市XYZ', '不存在城市', '亚特兰蒂斯']) {
  await check('invalid ' + bad + ' → null', () => {
    assert.equal(resolveChineseLocation(bad), null);
  });
}
await check('invalid 搜索无结果', () => {
  assert.equal(searchChinaLocations('测试不存在城市XYZ').length, 0);
});
console.log('=== 旧 8 城市坐标兼容(§24 元数据) ===');
await check('南京仍返回策展坐标', () => {
  const r = resolveChineseLocation('南京');
  assert.equal(typeof r.latitude, 'number');
  assert.equal(typeof r.longitude, 'number');
  assert.equal(r.latitude, 32.0603);
});

console.log('');
console.log('verify-china-location: ' + passed + ' checks PASS');
if (passed < 40) { console.error('FAIL'); process.exit(1); }
console.log('CHINA LOCATION PASS');
