/**
 * verify-liuren-calculator.mjs — Stage 6-E 大六壬 Calculator 运行时验证
 * 覆盖:加载/注册/输入校验/输出契约/天地盘/四课/三传/贵人/确定性/Golden 回归。
 * 用法:node scripts/verify-liuren-calculator.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const VALID = { date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' };

console.log('验证 liuren Calculator 加载与注册...');
await check('liuren Adapter 已注册(getAdapter)', () => {
  assert.equal(mc.getAdapter('liuren').methodId, 'liuren');
});

console.log('\n验证输入校验...');
await check('合法输入通过', () => {
  assert.equal(mc.validateLiurenInput(VALID).ok, true);
});
await check('非法日期 2026-02-30 被拒绝', () => {
  assert.equal(mc.validateLiurenInput({ ...VALID, date: '2026-02-30' }).ok, false);
});
await check('非法时间 25:99 被拒绝', () => {
  assert.equal(mc.validateLiurenInput({ ...VALID, time: '25:99' }).ok, false);
});
await check('非法时区被拒绝', () => {
  assert.equal(mc.validateLiurenInput({ ...VALID, timezone: 'Mars/Olympus' }).ok, false);
});
await check('缺 timezone 默认 Asia/Shanghai', () => {
  const { timezone, ...rest } = VALID;
  assert.equal(mc.normalizeLiurenInput(rest).timezone, 'Asia/Shanghai');
});

console.log('\n验证输出契约(FortuneChart<LiurenChartData>)...');
const fc = mc.calculateLiurenFortuneChart(VALID);
const c = fc.chart;
await check('FortuneChart 组装(method/liuren + chart)', () => {
  assert.equal(fc.method, 'liuren');
  assert.ok(fc.id.startsWith('liuren-'));
  assert.ok(c.plates && c.plates.entries.length === 12);
  assert.ok(c.fourLessons && c.fourLessons.length === 4);
  assert.ok(c.transmissions && ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'].includes(c.transmissions.initial));
  assert.ok(c.nobleman && c.nobleman.activeGui);
});
await check('天地盘:12 支天盘全为合法地支且无重复', () => {
  const heaven = c.plates.entries.map((e) => e.heavenBranch);
  assert.equal(new Set(heaven).size, 12);
  assert.ok(heaven.every((b) => BRANCHES.includes(b)));
});
await check('四课:上神来自天盘且 lower/upper 合法', () => {
  const heaven = c.plates.entries.map((e) => e.heavenBranch);
  for (const l of c.fourLessons) {
    assert.ok(BRANCHES.includes(l.lowerBranch));
    assert.ok(heaven.includes(l.upperBranch));
    assert.ok([1,2,3,4].includes(l.order));
  }
});
await check('三传:初/中/末传合法地支', () => {
  for (const k of ['initial','middle','final','faYong']) assert.ok(BRANCHES.includes(c.transmissions[k]));
});
await check('月将:中气口径(2026-08-15 大暑后 → 胜光/午)', () => {
  assert.equal(c.monthGeneral.name, '胜光');
  assert.equal(c.monthGeneral.branch, '午');
});
await check('占时:16:00 → 申时(day)', () => {
  assert.equal(c.zhanShi, '申');
  assert.equal(c.period, 'day');
});
await check('贵人:辛日昼贵在午(六辛逢马虎)', () => {
  assert.equal(c.nobleman.dayStem, '辛');
  assert.equal(c.nobleman.activeGui, '午');
});
await check('确定性:相同输入两次输出一致', () => {
  const fc2 = mc.calculateLiurenFortuneChart(VALID);
  assert.equal(JSON.stringify(fc.chart), JSON.stringify(fc2.chart));
});

console.log('\n验证 Golden Regression(确定性自洽)...');
const golden = JSON.parse(readFileSync('tests/golden/liuren/regression.json', 'utf8'));
await check('regression.json ' + golden.cases.length + ' 例全部一致', () => {
  for (const g of golden.cases) {
    const f = mc.calculateLiurenFortuneChart(g.input);
    const ch = f.chart;
    assert.equal(ch.dayGanzhi.stem + ch.dayGanzhi.branch, g.expected.dayGanzhi, g.id + ' day');
    assert.equal(ch.monthGeneral.branch, g.expected.monthGeneralBranch, g.id + ' mg');
    assert.equal(ch.plates.entries.map((e) => e.heavenBranch).join(''), g.expected.heavenPlate, g.id + ' plate');
    assert.equal(ch.fourLessons.map((l) => l.upperBranch).join(''), g.expected.fourLessons, g.id + ' lessons');
    assert.equal(ch.transmissions.initial + ch.transmissions.middle + ch.transmissions.final, g.expected.transmissions, g.id + ' chuan');
    assert.equal(ch.lessonType, g.expected.lessonType, g.id + ' type');
  }
});

console.log('\n验证验证状态诚实(无伪造 VERIFIED)...');
await check('golden-001 仍为 UNVERIFIED 占位(未被冒充)', () => {
  const g = JSON.parse(readFileSync('tests/golden/liuren/golden-001.json', 'utf8'));
  assert.equal(g.status, 'UNVERIFIED');
  assert.equal(g.expectedStatus, 'PLACEHOLDER_NOT_GROUND_TRUTH');
});

console.log('\n全部通过:' + passed + ' 项 ✓');
