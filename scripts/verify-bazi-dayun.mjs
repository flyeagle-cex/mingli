/**
 * verify-bazi-dayun.mjs — 大运结构验证(Stage 3-B)
 *
 * 结构性验证(contract shape / 单调 / 枚举 / 方向规则 / 虚岁一致性):
 * - direction:阳年男/阴年女 → forward;阴年男/阳年女 → backward(ADR-010 规则断言)
 * - cycles:数量合理(通常 9 步)、干支枚举合法、年龄/年份单调递增、每步 10 年
 * - 起运:cycles[0].startAge === cycles[0].startYear - 出生年 + 1(虚岁口径)
 * - 性别缺失 / other → 无 dayun + warning(不伪造)
 * 独立正确性(起运具体数值的外部对拍)不属于本脚本 —— 见 STAGE3_B_REPORT Dayun 状态。
 *
 * 用法:node scripts/verify-bazi-dayun.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

function chart(input) {
  return mc.calculateBaziFortuneChart({ timezone: 'Asia/Shanghai', ...input });
}

console.log('验证大运结构(1990-06-15 09:00 男)...');
const dy = chart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male' }).chart.dayun;
await check('direction 存在且为 forward/backward', () => {
  assert.ok(dy);
  assert.ok(dy.direction === 'forward' || dy.direction === 'backward');
  assert.equal(dy.direction, 'forward'); // 庚午阳年男 → 顺
});
await check('cycles 数量合理(6–12)且首步非空', () => {
  assert.ok(dy.cycles.length >= 6 && dy.cycles.length <= 12);
  assert.equal(dy.cycles[0].stem.length, 1);
  assert.equal(dy.cycles[0].branch.length, 1);
});
await check('干支枚举合法', () => {
  for (const c of dy.cycles) {
    assert.ok(STEMS.includes(c.stem), 'stem ' + c.stem);
    assert.ok(BRANCHES.includes(c.branch), 'branch ' + c.branch);
  }
});
await check('年龄/年份单调递增,每步 10 年', () => {
  for (let i = 0; i < dy.cycles.length; i++) {
    const c = dy.cycles[i];
    assert.ok(c.endAge - c.startAge === 9, '每步 10 年(虚岁差 9)');
    assert.ok(c.endYear - c.startYear === 9, '每步 10 公历年(差 9)');
    if (i > 0) {
      assert.ok(c.startAge > dy.cycles[i - 1].startAge);
      assert.ok(c.startYear > dy.cycles[i - 1].startYear);
    }
  }
});
await check('起运虚岁一致(cycles[0].startAge === startYear - 出生年 + 1)', () => {
  assert.equal(dy.startAge, dy.cycles[0].startAge);
  assert.equal(dy.startAge, dy.cycles[0].startYear - 1990 + 1);
  assert.match(dy.startDate, /^\d{4}-\d{2}-\d{2}$/);
});
await check('起运 startDate 在出生年之后', () => {
  assert.ok(dy.startDate.slice(0, 4) >= '1990');
});

console.log('验证方向规则(ADR-010:阳男阴女顺,阴男阳女逆)...');
await check('阳年男 → forward(1990-06-15 庚午)', () => {
  assert.equal(chart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male' }).chart.dayun.direction, 'forward');
});
await check('阳年女 → backward', () => {
  assert.equal(chart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'female' }).chart.dayun.direction, 'backward');
});
await check('阴年男 → backward(2000-01-01 己卯)', () => {
  assert.equal(chart({ birthDate: '2000-01-01', birthTime: '00:00', gender: 'male' }).chart.dayun.direction, 'backward');
});
await check('阴年女 → forward', () => {
  assert.equal(chart({ birthDate: '2000-01-01', birthTime: '00:00', gender: 'female' }).chart.dayun.direction, 'forward');
});

console.log('验证性别缺失/other 处理...');
await check('gender 缺失 → dayun 省略 + warning', () => {
  const fc = chart({ birthDate: '1990-06-15', birthTime: '09:00' });
  assert.equal(fc.chart.dayun, undefined);
  assert.ok(fc.warnings.some((w) => w.includes('大运暂不计算')));
});
await check('gender=other → dayun 省略 + warning', () => {
  const fc = chart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'other' });
  assert.equal(fc.chart.dayun, undefined);
  assert.ok(fc.warnings.some((w) => w.includes('大运暂不计算')));
});

console.log('验证大运证据与契约...');
await check('含大运时 evidence 出现大运规则条目', () => {
  const fc = chart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male' });
  assert.ok(fc.evidence.some((e) => e.rule.includes('大运方向')));
  assert.ok(fc.evidence.some((e) => e.rule.includes('起运')));
  assert.ok(fc.evidence.some((e) => e.rule.includes('大运干支序列')));
});
await check('晚子时 + 大运可同时输出(不冲突)', () => {
  const fc = chart({ birthDate: '2000-01-01', birthTime: '23:30', gender: 'male' });
  assert.ok(fc.chart.dayun);
  assert.ok(fc.warnings.some((w) => w.includes('晚子时')));
});

console.log(`\n全部通过:${passed} 项 ✓`);
