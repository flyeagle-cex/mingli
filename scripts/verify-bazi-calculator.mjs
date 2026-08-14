/**
 * verify-bazi-calculator.mjs — Stage 3-A 八字 Calculator 运行时验证
 *
 * 基于构建产物(packages/method-core/dist),沙箱内 vitest 不可用时承担自动测试。
 * 覆盖:加载/注册 / 合法输入 / 非法输入(日期·时间·真太阳时·时区)/ 输出契约 /
 *      五行合计 / 十神长度 / 无 MOCK 标记 / warnings 形状 / 确定性 / FortuneChart 组装。
 *
 * 用法:node scripts/verify-bazi-calculator.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const { ValidationError } = mc;

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const VALID = {
  birthDate: '2004-03-02',
  birthTime: '13:30',
  birthPlace: '江苏 南京',
  gender: 'female',
  timezone: 'Asia/Shanghai',
  useTrueSolarTime: false,
};

const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const WUXING = ['wood','fire','earth','metal','water'];

console.log('验证 bazi Calculator 加载与注册...');
await check('bazi Adapter 已注册(getAdapter)', () => {
  assert.equal(mc.getAdapter('bazi').methodId, 'bazi');
});

console.log('\n验证输入校验...');
await check('合法输入通过', () => {
  const r = mc.validateBaziInput(VALID);
  assert.equal(r.ok, true);
  assert.equal(r.errors.length, 0);
});
await check('非法日期 2026-02-30 被拒绝(不自动纠正)', () => {
  const r = mc.validateBaziInput({ ...VALID, birthDate: '2026-02-30' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.field === 'birthDate' && e.code === 'invalid_date'));
});
await check('非法时间 25:99 被拒绝', () => {
  const r = mc.validateBaziInput({ ...VALID, birthTime: '25:99' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.field === 'birthTime' && e.code === 'invalid_time'));
});
await check('useTrueSolarTime=true 被拒绝(不静默忽略)', () => {
  try {
    mc.calculateBaziFortuneChart({ ...VALID, useTrueSolarTime: true });
    assert.fail('should throw');
  } catch (e) {
    assert.ok(e instanceof ValidationError);
    assert.ok(e.errors.some((x) => x.code === 'unsupported_true_solar_time'));
  }
});
await check('非法 IANA 时区被拒绝', () => {
  const r = mc.validateBaziInput({ ...VALID, timezone: 'Mars/Olympus' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.field === 'timezone'));
});
await check('缺 timezone 默认 Asia/Shanghai + warning', () => {
  const { timezone, ...rest } = VALID;
  const n = mc.normalizeBaziInput(rest);
  assert.equal(n.timezone, 'Asia/Shanghai');
  const v = mc.validateBaziInput(rest);
  assert.ok(v.warnings.some((w) => w.includes('Asia/Shanghai')));
});

console.log('\n验证输出契约(EngineOutput + FortuneChart)...');
const out = await mc.toEngineOutput(mc.getAdapter('bazi'), VALID);
await check('engineOutput.method === bazi', () => {
  assert.equal(out.method, 'bazi');
});
await check('四柱结构合法(天干/地支枚举)', () => {
  const p = out.chart.fourPillars;
  for (const k of ['year', 'month', 'day', 'hour']) {
    assert.ok(STEMS.includes(p[k].stem), `${k}.stem 合法`);
    assert.ok(BRANCHES.includes(p[k].branch), `${k}.branch 合法`);
  }
});
await check('五行分布合计 = 8(四柱 8 字)', () => {
  const d = out.chart.fiveElements.distribution;
  const total = WUXING.reduce((s, k) => s + d[k], 0);
  assert.equal(total, 8);
});
await check('十神长度 = 4', () => {
  assert.equal(out.chart.tenGods.length, 4);
});
await check('真实输出无 MOCK 标记', () => {
  assert.ok(!out.warnings.some((w) => w.includes('MOCK_ONLY') || w.includes('MOCK')));
  assert.ok(!JSON.stringify(out.chart).includes('(MOCK)'));
});
await check('warnings 为字符串数组且含 Golden 未验证提示', () => {
  assert.ok(Array.isArray(out.warnings));
  assert.ok(out.warnings.every((w) => typeof w === 'string'));
  assert.ok(out.warnings.some((w) => w.includes('独立 Golden 对拍验证')));
});
await check('provenance 含算法与规则条目', () => {
  assert.ok(out.provenance.some((p) => p.kind === 'algorithm' && p.id === 'lunar-javascript'));
  assert.ok(out.provenance.some((p) => p.kind === 'rule'));
});

const fc = mc.calculateBaziFortuneChart(VALID);
await check('FortuneChart<BaziChartData> 组装', () => {
  assert.equal(fc.method, 'bazi');
  assert.ok(fc.id.startsWith('bazi-'));
  assert.ok(typeof fc.createdAt === 'string');
  assert.equal(fc.input.birthDate, VALID.birthDate);
  assert.ok(fc.calendar && typeof fc.calendar.libraryVersion === 'string');
  assert.ok(Array.isArray(fc.evidence) && fc.evidence.length >= 3);
  assert.ok(Array.isArray(fc.warnings));
});
await check('确定性:相同输入两次输出一致', () => {
  const fc2 = mc.calculateBaziFortuneChart(VALID);
  assert.equal(JSON.stringify(fc.chart), JSON.stringify(fc2.chart));
});
await check('晚子时(23:30)日柱不换日 + 时干按次日(契约记录)', () => {
  const late = mc.calculateBaziFortuneChart({ ...VALID, birthTime: '23:30' });
  const day = late.chart.fourPillars.day.stem + late.chart.fourPillars.day.branch;
  // 2000-01-01 基准:23:30 日柱 = 戊午(不换日),时柱 = 甲子(次日己日 起甲子)
  const base = mc.calculateBaziFortuneChart({ ...VALID, birthDate: '2000-01-01', birthTime: '23:30' });
  assert.equal(base.chart.fourPillars.day.stem + base.chart.fourPillars.day.branch, '戊午');
  assert.equal(base.chart.fourPillars.hour.stem + base.chart.fourPillars.hour.branch, '甲子');
  assert.ok(base.warnings.some((w) => w.includes('晚子时')));
  void day;
});

console.log('\n验证十神映射全表(100 组合 vs lunar-javascript SHI_SHEN)...');
const { LunarUtil } = require('lunar-javascript');
const GANS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
await check('十神映射 100 组合与库标准表一致', () => {
  let mismatches = 0;
  for (const day of GANS) {
    for (const other of GANS) {
      const ours = mc.tenGodOf(day, other);
      const lib = LunarUtil.SHI_SHEN[day + other];
      if (ours !== lib) { mismatches += 1; if (mismatches <= 5) console.log('  mismatch:', day, other, ours, 'vs', lib); }
    }
  }
  assert.equal(mismatches, 0);
});

console.log(`\n全部通过:${passed} 项 ✓`);