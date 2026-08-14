/**
 * verify-bazi-golden.mjs — bazi Golden Case runner(Stage 3-B 扩展)
 *
 * 读 tests/golden/bazi/*.json:
 * - status = VERIFIED  :与 expected 严格比对(四柱),并**实时独立复核**
 *                       (solarlunar@3.1.0 独立历法库 + 儒略日日柱公式 + 五鼠遁时柱规则);
 *                       独立复核不一致 → FAIL(§6:VERIFIED failure 属阻塞,须调查,不得掩盖)。
 * - status = REGRESSION:自一致性回归(不计 VERIFIED)。
 * - status = UNVERIFIED / PLACEHOLDER:SKIP(不得当 PASS)。
 *
 * 输出:TOTAL / VERIFIED / UNVERIFIED / PASS / FAIL / SKIP + 分类。
 * 用法:node scripts/verify-bazi-golden.mjs(需先 npm run build;独立复核需根 devDependency solarlunar)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const solarLunar = require('solarlunar').default;
const { Lunar } = require('lunar-javascript');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'tests', 'golden', 'bazi');

const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const ZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const JIE = ['立春','惊蛰','清明','立夏','芒种','小暑','立秋','白露','寒露','立冬','大雪','小寒'];
const CAT_MAP = { normal: 'NORMAL', 'jieqi-boundary': 'JIEQI_BOUNDARY', 'year-boundary': 'YEAR_BOUNDARY', 'zi-hour': 'MIDNIGHT', 'leap-special': 'LEAP_SPECIAL', timezone: 'TIMEZONE' };

function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
function dayGanzhiByJdn(y, m, d) {
  const idx = ((jdn(y, m, d) + 49) % 60 + 60) % 60;
  return GAN[idx % 10] + ZHI[idx % 12];
}
function timeZhiIndex(h) { return Math.floor(((h + 1) % 24) / 2); }
function hourGanzhiByRule(dayGanIndex, h) {
  const tz = timeZhiIndex(h);
  return GAN[(dayGanIndex % 5 * 2 + tz) % 10] + ZHI[tz];
}
const GAN_INDEX = Object.fromEntries(GAN.map((g, i) => [g, i]));

function jieqiInfo(y, m, d) {
  const lunar = Lunar.fromDate(new Date(y, m - 1, d, 12, 0));
  const prev = lunar.getPrevJieQi();
  const next = lunar.getNextJieQi();
  const ymd = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const hit = (j) => j && j.getName && JIE.includes(j.getName()) && j.getSolar().toYmd() === ymd;
  if (hit(next)) return { name: next.getName(), moment: next.getSolar().toYmdHms() };
  if (hit(prev)) return { name: prev.getName(), moment: prev.getSolar().toYmdHms() };
  return null;
}

/** 独立复核:返回 { year?, month?, day, hour } 可比较字段(null = 该格不纳入双源,convention difference) */
function independentCheck(input) {
  const [y, m, d] = input.birthDate.split('-').map(Number);
  const h = Number(input.birthTime.slice(0, 2));
  const sl = solarLunar.solar2lunar(y, m, d);
  const jq = jieqiInfo(y, m, d);
  const afterMoment = jq ? (h * 60 + Number(input.birthTime.slice(3, 5))) > (Number(jq.moment.slice(11, 13)) * 60 + Number(jq.moment.slice(14, 16))) : true;
  const yComparable = !(jq && !afterMoment);
  // 日柱(独立三源:solarlunar + JDN)
  const day = sl.gzDay;
  const dayJdn = dayGanzhiByJdn(y, m, d);
  // 时柱(五鼠遁,晚子时按次日日干 — ADR-010)
  const dayGanIndex = GAN_INDEX[day[0]];
  const hourBase = (h === 23) ? (dayGanIndex + 1) % 10 : dayGanIndex;
  const hour = hourGanzhiByRule(hourBase, h);
  return {
    year: yComparable ? sl.gzYear : null,
    month: yComparable ? sl.gzMonth : null,
    day, dayJdn, hour,
    note: jq && !afterMoment ? jq.name + ' 节当日交节前:按时刻切(本项目) vs 按日切(solarlunar) — convention difference,年/月不纳入双源' : null,
  };
}

function loadCases() {
  const out = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    if (Array.isArray(raw.cases)) out.push(...raw.cases);
    else out.push(raw);
  }
  return out;
}

function runCase(c) {
  const input = { ...c.input, useTrueSolarTime: false };
  const chart = mc.calculateBaziFortuneChart(input);
  const p = chart.chart.fourPillars;
  const got = {
    yearPillar: p.year.stem + p.year.branch,
    monthPillar: p.month.stem + p.month.branch,
    dayPillar: p.day.stem + p.day.branch,
    hourPillar: p.hour.stem + p.hour.branch,
  };
  const mismatches = [];
  if (c.status === 'VERIFIED') {
    const exp = c.expected;
    const fields = [['yearPillar', '年柱'], ['monthPillar', '月柱'], ['dayPillar', '日柱'], ['hourPillar', '时柱']];
    for (const [f, label] of fields) {
      const g = got[f], e = exp[f] || {};
      if (g !== (e.stem || '') + (e.branch || '')) mismatches.push(label + ': got ' + g + ' vs exp ' + (e.stem || '') + (e.branch || ''));
    }
    // 实时独立复核(双源+公式)
    const ind = independentCheck(input);
    if (ind.note) indNotes.push({ id: c.id, note: ind.note });
    for (const [f, label] of [['year', '年柱'], ['month', '月柱']]) {
      const v = ind[f];
      if (v !== null && got[f + 'Pillar'] !== v) mismatches.push(label + '(独立源 solarlunar): got ' + got[f + 'Pillar'] + ' vs ' + v);
    }
    if (got.dayPillar !== ind.day) mismatches.push('日柱(独立源 solarlunar): got ' + got.dayPillar + ' vs ' + ind.day);
    if (got.dayPillar !== ind.dayJdn) mismatches.push('日柱(独立公式 JDN): got ' + got.dayPillar + ' vs ' + ind.dayJdn);
    if (got.hourPillar !== ind.hour) mismatches.push('时柱(独立规则 五鼠遁): got ' + got.hourPillar + ' vs ' + ind.hour);
  } else {
    const exp = c.expected;
    if (got.yearPillar !== (exp.yearPillar?.stem || '') + (exp.yearPillar?.branch || '')) mismatches.push('yearPillar');
    if (got.monthPillar !== (exp.monthPillar?.stem || '') + (exp.monthPillar?.branch || '')) mismatches.push('monthPillar');
    if (got.dayPillar !== (exp.dayPillar?.stem || '') + (exp.dayPillar?.branch || '')) mismatches.push('dayPillar');
    if (got.hourPillar !== (exp.hourPillar?.stem || '') + (exp.hourPillar?.branch || '')) mismatches.push('hourPillar');
    if (exp.tenGods && JSON.stringify(chart.chart.tenGods) !== JSON.stringify(exp.tenGods)) mismatches.push('tenGods');
    if (exp.fiveElements && JSON.stringify(chart.chart.fiveElements?.distribution) !== JSON.stringify(exp.fiveElements)) mismatches.push('fiveElements');
  }
  return { got, mismatches };
}

const cases = loadCases();
const stats = { total: 0, verified: 0, unverified: 0, pass: 0, fail: 0, skip: 0 };
const categories = {};
const failures = [];
const indNotes = [];

for (const c of cases) {
  stats.total += 1;
  const cat = CAT_MAP[c.category] || c.category || 'OTHER';
  categories[cat] = (categories[cat] || 0) + 1;
  if (c.status === 'VERIFIED') stats.verified += 1;
  else stats.unverified += 1;

  if (c.status === 'UNVERIFIED' || c.status === 'PLACEHOLDER_NOT_GROUND_TRUTH' || c.status === 'PLACEHOLDER') {
    stats.skip += 1;
    continue;
  }
  if (c.status !== 'VERIFIED' && c.status !== 'REGRESSION') { stats.skip += 1; continue; }
  try {
    const { mismatches } = runCase(c);
    if (mismatches.length === 0) stats.pass += 1;
    else { stats.fail += 1; failures.push({ id: c.id, status: c.status, mismatches }); }
  } catch (e) {
    stats.fail += 1;
    failures.push({ id: c.id, status: c.status, error: String(e.message || e) });
  }
}

console.log('==== bazi Golden Runner(Stage 3-B) ====');
console.log('TOTAL      :', stats.total);
console.log('VERIFIED   :', stats.verified);
console.log('UNVERIFIED :', stats.unverified);
console.log('PASS       :', stats.pass);
console.log('FAIL       :', stats.fail);
console.log('SKIP       :', stats.skip);
console.log('CATEGORIES :', JSON.stringify(categories));
if (failures.length) {
  console.log('\nFAILURES(阻塞,须调查,不得掩盖/改 expected):');
  for (const f of failures) console.log(' -', f.id, f.status, JSON.stringify(f.mismatches || f.error));
  process.exitCode = 1;
} else {
  console.log('\n无失败:VERIFIED(含实时独立复核)与 REGRESSION 全部一致。');
}