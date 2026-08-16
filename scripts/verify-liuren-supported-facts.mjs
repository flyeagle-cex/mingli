/**
 * verify-liuren-supported-facts.mjs(Stage 6-J,WP-H,§34-36)
 * - UNSUPPORTED_FACT_CLAIM:驿马/劫财/印星/十神/六亲/神煞/流年 非否定语境 → fail closed;
 * - 否定语境(limitations 声明"未纳入")不误伤;
 * - meihua 守卫同样覆盖(神煞/十神等)。
 * 用法:node scripts/verify-liuren-supported-facts.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const fc = mc.calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' });
const f = mc.extractLiurenFeatures(fc.chart);
const liBase = {
  method: 'liuren', chartId: 't', mode: 'concise',
  summary: { key: 's', title: '摘要', content: '', featureIds: ['liuren.four_lessons'], ruleIds: [], chartRefs: [] },
  structure: [], transmissionsSection: { key: 'tt', title: '三传', content: '', featureIds: ['liuren.three_transmissions'], ruleIds: [], chartRefs: [] },
  limitations: [], warnings: [],
};
const liInterp = (content) => ({ ...liBase, summary: { ...liBase.summary, content } });

console.log('=== §34:Liuren 未计算事实 fail closed ===');
for (const [term, text] of [
  ['驿马', '末传寅木为驿马,主出行变动。'],
  ['劫财', '干上神申金为日之劫财。'],
  ['印星', '支上神未土为日之印星。'],
  ['十神', '从十神角度看,申为比肩。'],
  ['六亲', '此课六亲中父母爻当旺。'],
  ['神煞', '此课天德神煞入传,主吉。'],
  ['流年', '结合今年流年来看,午年冲动子水。'],
]) {
  await check(term + ' 非否定出现 → error UNSUPPORTED_FACT_CLAIM', () => {
    const issues = ic.checkLiurenConsistency(fc.chart, f, liInterp(text));
    assert.ok(issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
  });
}
await check('否定语境 "未纳入神煞/流年" → 无 UNSUPPORTED error', () => {
  const text = '本解读未纳入神煞、流年、六亲等未在课盘中计算的内容。';
  const issues = ic.checkLiurenConsistency(fc.chart, f, liInterp(text));
  assert.ok(!issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
});
await check('正常课盘解读(无未计算术语)→ 无 UNSUPPORTED error', () => {
  const issues = ic.checkLiurenConsistency(fc.chart, f, liInterp('此课为贼克课,初传午火发用。'));
  assert.ok(!issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM'), JSON.stringify(issues));
});

console.log('=== Meihua 守卫覆盖 ===');
const mfc = mc.calculateMeihuaFortuneChart({ modeId: 'number', numberA: 123, numberB: 456 });
const mf = mc.extractMeihuaFeatures(mfc.chart);
const meBase = {
  method: 'meihua', divinationId: 'd1', chartId: 't', mode: 'concise',
  summary: { key: 's', title: '摘要', content: '', featureIds: ['meihua.original_hexagram'], ruleIds: [], chartRefs: [] },
  hexagramSection: { key: 'h', title: '本卦', content: '', featureIds: ['meihua.original_hexagram'], ruleIds: [], chartRefs: [] },
  changeSection: { key: 'c', title: '变卦', content: '', featureIds: ['meihua.changed_hexagram'], ruleIds: [], chartRefs: [] },
  limitations: [], warnings: [],
};
await check('meihua:神煞非否定 → error', () => {
  const issues = ic.checkMeihuaConsistency(mfc.chart, mf, { ...meBase, summary: { ...meBase.summary, content: '此卦神煞主凶。' } });
  assert.ok(issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
});
await check('meihua:劫财(跨体系术语)→ error', () => {
  const issues = ic.checkMeihuaConsistency(mfc.chart, mf, { ...meBase, summary: { ...meBase.summary, content: '体卦为劫财。' } });
  assert.ok(issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
});
await check('meihua:正常解读 → 无 error', () => {
  const issues = ic.checkMeihuaConsistency(mfc.chart, mf, { ...meBase, summary: { ...meBase.summary, content: '本卦为晋,体离用坤。' } });
  assert.ok(!issues.some((i) => i.severity === 'error'), JSON.stringify(issues));
});

console.log('');
console.log('verify-liuren-supported-facts: ' + passed + ' checks PASS');
if (passed < 12) { console.error('FAIL'); process.exit(1); }
console.log('LIUREN SUPPORTED FACTS PASS');
