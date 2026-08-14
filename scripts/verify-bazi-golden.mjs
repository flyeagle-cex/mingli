/**
 * verify-bazi-golden.mjs — bazi Golden Case / 回归 runner(Stage 3-A)
 *
 * 读 tests/golden/bazi/*.json(含 regression.json 数组格式)与 Calculator 对拍:
 * - status = VERIFIED  :真实对拍,严格比对(PASS/FAIL,计入 Verified 数);
 * - status = REGRESSION:自一致性回归(不计入 Verified,仅确定性/契约);
 * - status = UNVERIFIED / PLACEHOLDER_NOT_GROUND_TRUTH:SKIP(不得当 PASS,§82)。
 *
 * 输出:TOTAL / VERIFIED / UNVERIFIED / PASS / FAIL / SKIP + 分类覆盖。
 * 用法:node scripts/verify-bazi-golden.mjs(需先 npm run build)
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'tests', 'golden', 'bazi');

const PILLARS = ['year', 'month', 'day', 'hour'];
const FIELDS = { yearPillar: 'year', monthPillar: 'month', dayPillar: 'day', hourPillar: 'hour' };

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
    yearPillar: { stem: p.year.stem, branch: p.year.branch },
    monthPillar: { stem: p.month.stem, branch: p.month.branch },
    dayPillar: { stem: p.day.stem, branch: p.day.branch },
    hourPillar: { stem: p.hour.stem, branch: p.hour.branch },
  };
  const exp = c.expected;
  const mismatches = [];
  for (const [f, key] of Object.entries(FIELDS)) {
    const g = got[f], e = exp[f] || {};
    if (g.stem !== e.stem || g.branch !== e.branch) mismatches.push(f + ': got ' + g.stem + g.branch + ' vs exp ' + (e.stem || '') + (e.branch || ''));
  }
  if (exp.tenGods && !mismatches.length) {
    const g = chart.chart.tenGods || [];
    if (JSON.stringify(g) !== JSON.stringify(exp.tenGods)) mismatches.push('tenGods: got ' + g.join(',') + ' vs exp ' + exp.tenGods.join(','));
  }
  if (exp.fiveElements && !mismatches.length) {
    const g = chart.chart.fiveElements?.distribution || {};
    if (JSON.stringify(g) !== JSON.stringify(exp.fiveElements)) mismatches.push('fiveElements mismatch');
  }
  return { got, mismatches };
}

const cases = loadCases();
const stats = { total: 0, verified: 0, unverified: 0, pass: 0, fail: 0, skip: 0 };
const categories = {};
const failures = [];

for (const c of cases) {
  stats.total += 1;
  const cat = c.category || 'uncategorized';
  categories[cat] = (categories[cat] || 0) + 1;
  if (c.status === 'VERIFIED') stats.verified += 1;
  else stats.unverified += 1;

  if (c.status === 'UNVERIFIED' || c.status === 'PLACEHOLDER_NOT_GROUND_TRUTH' || c.status === 'PLACEHOLDER') {
    stats.skip += 1;
    continue;
  }
  if (c.status !== 'VERIFIED' && c.status !== 'REGRESSION') {
    stats.skip += 1;
    continue;
  }
  try {
    const { mismatches } = runCase(c);
    if (mismatches.length === 0) stats.pass += 1;
    else { stats.fail += 1; failures.push({ id: c.id, status: c.status, mismatches }); }
  } catch (e) {
    stats.fail += 1;
    failures.push({ id: c.id, status: c.status, error: String(e.message || e) });
  }
}

console.log('==== bazi Golden / Regression Runner ====');
console.log('TOTAL      :', stats.total);
console.log('VERIFIED   :', stats.verified, '(真实外部对拍;当前 0 → 状态 IMPLEMENTED,非 VERIFIED)');
console.log('UNVERIFIED :', stats.unverified);
console.log('PASS       :', stats.pass, '(VERIFIED + REGRESSION 通过)');
console.log('FAIL       :', stats.fail);
console.log('SKIP       :', stats.skip, '(UNVERIFIED / PLACEHOLDER 不计数)');
console.log('CATEGORIES :', JSON.stringify(categories, null, 0));
if (failures.length) {
  console.log('\nFAILURES:');
  for (const f of failures) console.log(' -', f.id, f.status, JSON.stringify(f.mismatches || f.error));
  process.exitCode = 1;
} else {
  console.log('\n无失败(VERIFIED/REGRESSION 全部一致)。');
}
void existsSync;
