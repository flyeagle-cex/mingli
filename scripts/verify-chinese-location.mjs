/**
 * verify-chinese-location.mjs — Stage 6-I Chinese Location Resolver Verify(§44/§27/§26)
 * 纯库级(无需 server):中文城市别名矩阵 + timezone 归一 + 无上海静默回退 + Liuren Truth 不变性。
 * 用法:node scripts/verify-chinese-location.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const { resolveChineseLocation, CHINESE_CITY_REGISTRY, validateLiurenInput, normalizeLiurenInput, calculateLiurenFortuneChart } = mc;

console.log('=== §27:中文城市别名矩阵(Chinese-first) ===');
const ZH_MATRIX = [
  ['上海', '上海市', '上海市'],
  ['上海市', '上海市', '上海市'],
  ['南京', '南京市', '江苏省'],
  ['南京市', '南京市', '江苏省'],
  ['江苏南京', '南京市', '江苏省'],
  ['江苏省南京市', '南京市', '江苏省'],
  ['北京', '北京市', '北京市'],
  ['北京市', '北京市', '北京市'],
  ['广州', '广州市', '广东省'],
  ['广东广州', '广州市', '广东省'],
  ['成都', '成都市', '四川省'],
  ['四川成都', '成都市', '四川省'],
  ['昆明', '昆明市', '云南省'],
  ['云南昆明', '昆明市', '云南省'],
  ['杭州', '杭州市', '浙江省'],
  ['浙江杭州', '杭州市', '浙江省'],
  ['西安', '西安市', '陕西省'],
  ['陕西西安', '西安市', '陕西省'],
];
for (const [input, cityZh, provinceZh] of ZH_MATRIX) {
  await check('中文城市 ' + input + ' → ' + cityZh, () => {
    const r = resolveChineseLocation(input);
    assert.ok(r, input + ' 必须解析成功');
    assert.equal(r.cityZh, cityZh, input + ' cityZh');
    assert.equal(r.provinceZh, provinceZh, input + ' provinceZh');
    assert.equal(r.countryCode, 'CN');
    assert.equal(r.timezone, 'Asia/Shanghai', input + ' timezone(§26)');
  });
}

console.log('=== §18:英文兼容(optional,非必需) ===');
for (const input of ['Shanghai', 'Nanjing', 'Beijing', 'shanghai', 'nanjing', 'Guangzhou']) {
  await check('英文兼容 ' + input, () => {
    assert.ok(resolveChineseLocation(input), input + ' 英文别名应兼容');
  });
}

console.log('=== 坐标 sanity:不是全部上海坐标(§25) ===');
await check('8 城市坐标互不相同且在中国范围内', () => {
  assert.equal(CHINESE_CITY_REGISTRY.length, 8, 'MVP 8 城市');
  const coords = new Set(CHINESE_CITY_REGISTRY.map((c) => c.latitude + ',' + c.longitude));
  assert.equal(coords.size, 8, '坐标不得全部相同(不得全部=上海)');
  for (const c of CHINESE_CITY_REGISTRY) {
    assert.ok(c.latitude >= 18 && c.latitude <= 54, c.cityZh + ' lat 越界');
    assert.ok(c.longitude >= 73 && c.longitude <= 135, c.cityZh + ' lon 越界');
    assert.equal(c.timezone, 'Asia/Shanghai', c.cityZh + ' timezone(§26)');
  }
});

console.log('=== §14:无上海静默回退 ===');
for (const bad of ['测试不存在城市XYZ', '不存在城市', '亚特兰蒂斯', '', '   ']) {
  await check('无效城市 ' + JSON.stringify(bad) + ' → null(不回退上海)', () => {
    const r = resolveChineseLocation(bad);
    assert.equal(r, null, '必须为 null,严禁静默回退上海');
  });
}

console.log('=== liuren validate/normalize 城市契约 ===');
await check('validate: city=南京 ok,无 timezone 错误', () => {
  const v = validateLiurenInput({ date: '2026-08-15', time: '16:00', city: '南京' });
  assert.equal(v.ok, true, JSON.stringify(v.errors));
});
await check('validate: city=不存在 → location_not_found(字段级中文错误)', () => {
  const v = validateLiurenInput({ date: '2026-08-15', time: '16:00', city: '测试不存在城市XYZ' });
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => e.field === 'city' && e.code === 'location_not_found'), JSON.stringify(v.errors));
});
await check('validate: city 空串 → invalid_city', () => {
  const v = validateLiurenInput({ date: '2026-08-15', time: '16:00', city: '' });
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => e.field === 'city' && e.code === 'invalid_city'), JSON.stringify(v.errors));
});
await check('validate: city=南京 + timezone=Asia/Tokyo → city 优先 + warning', () => {
  const v = validateLiurenInput({ date: '2026-08-15', time: '16:00', city: '南京', timezone: 'Asia/Tokyo' });
  assert.equal(v.ok, true, JSON.stringify(v.errors));
  assert.ok(v.warnings.some((w) => w.includes('南京市') && w.includes('Asia/Shanghai')), JSON.stringify(v.warnings));
});
await check('normalize: city=南京 → timezone=Asia/Shanghai + location 元数据', () => {
  const n = normalizeLiurenInput({ date: '2026-08-15', time: '16:00', city: '南京' });
  assert.equal(n.timezone, 'Asia/Shanghai');
  assert.equal(n.location.cityZh, '南京市');
  assert.equal(n.location.provinceZh, '江苏省');
  assert.ok(typeof n.location.latitude === 'number' && typeof n.location.longitude === 'number');
});
await check('normalize: 无 city 无 timezone → 默认 Asia/Shanghai(兼容旧契约)', () => {
  const n = normalizeLiurenInput({ date: '2026-08-15', time: '16:00' });
  assert.equal(n.timezone, 'Asia/Shanghai');
  assert.equal(n.location, undefined);
});

console.log('=== §32:Liuren Truth 不变性(city 不影响起课) ===');
await check('同日期时间:city=南京 vs 纯 timezone → 盘面完全一致', () => {
  const a = calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', city: '南京' });
  const b = calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' });
  const pick = (c) => JSON.stringify({
    dayGanzhi: c.chart.dayGanzhi,
    monthGeneral: c.chart.monthGeneral,
    plates: c.chart.plates,
    fourLessons: c.chart.fourLessons,
    transmissions: c.chart.transmissions,
    nobleman: c.chart.nobleman,
    lessonType: c.chart.lessonType,
  });
  assert.equal(pick(a), pick(b), 'location 不得改变天地盘/四课/三传/月将/贵人');
});
await check('多城市盘面一致性:南京/北京/昆明 同占时盘面一致', () => {
  const charts = ['南京', '北京', '昆明'].map((city) =>
    calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', city })
  );
  const pick = (c) => JSON.stringify({ d: c.chart.dayGanzhi, t: c.chart.transmissions, f: c.chart.fourLessons });
  assert.equal(pick(charts[0]), pick(charts[1]));
  assert.equal(pick(charts[0]), pick(charts[2]));
});

console.log('');
console.log('verify-chinese-location: ' + passed + ' checks PASS');
if (passed < 36) { console.error('FAIL'); process.exit(1); }
console.log('CHINESE LOCATION VERIFY PASS');
