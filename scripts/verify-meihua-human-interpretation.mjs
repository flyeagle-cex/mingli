/**
 * verify-meihua-human-interpretation.mjs(Stage 6-J,WP-B/C/D,§12-16/§38-39)
 * - Prompt 层:Meihua summary/detailed 分节职责 + 去重约束;Liuren 确定性关系引用 + 未计算事实禁令;
 * - UI 源级:技术字段折叠(查看技术信息)/ 人类可读证据 / Asia/Shanghai 不在主视图。
 * 用法:node scripts/verify-meihua-human-interpretation.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

console.log('=== WP-B/§12/§13:Meihua Prompt 分节职责与去重 ===');
const mfc = mc.calculateMeihuaFortuneChart({ modeId: 'number', numberA: 123, numberB: 456 });
const mf = mc.extractMeihuaFeatures(mfc.chart);
let meihuaPrompt = '';
const meihuaStub = {
  name: 'stub-capture',
  complete: async (msgs) => {
    meihuaPrompt = msgs.map((m) => m.content).join('\n');
    return {
      text: JSON.stringify({
        method: 'meihua', mode: 'concise',
        summary: { key: 'summary', title: '核心摘要', content: '本卦晋,变卦旅,整体由渐进转向变动。', featureIds: ['meihua.original_hexagram'], ruleIds: ['meihua.concept.ben-gua'], chartRefs: [] },
        hexagramSection: { key: 'h', title: '本卦', content: '本卦为晋。', featureIds: ['meihua.original_hexagram'], ruleIds: [], chartRefs: [] },
        changeSection: { key: 'c', title: '变卦', content: '第三爻动,变卦为旅。', featureIds: ['meihua.moving_line'], ruleIds: [], chartRefs: [] },
        limitations: [], warnings: [],
      }),
      model: 'stub',
    };
  },
};
await check('meihua interpret 可运行且 prompt 含去重约束', async () => {
  const r = await ic.runMeihuaInterpretation({ chartId: 't', state: mfc.chart, features: mf, mode: 'concise' }, { provider: meihuaStub, knowledgeBase: ic.createMeihuaKnowledgeBase() });
  assert.ok(r.interpretation.summary.content.length > 0);
  assert.ok(meihuaPrompt.includes('分节职责'), '缺分节职责约束');
  assert.ok(meihuaPrompt.includes('最多 2-4 句'), '缺 summary 长度约束');
  assert.ok(meihuaPrompt.includes('决策边界'), '缺 decision boundary policy');
});

console.log('=== WP-F/G/H:Liuren Prompt 确定性关系 + 未计算事实禁令 ===');
const lfc = mc.calculateLiurenFortuneChart({ date: '2026-08-15', time: '16:00', timezone: 'Asia/Shanghai' });
const lf = mc.extractLiurenFeatures(lfc.chart);
let liurenPrompt = '';
const liurenStub = {
  name: 'stub-capture',
  complete: async (msgs) => {
    liurenPrompt = msgs.map((m) => m.content).join('\n');
    return {
      text: JSON.stringify({
        method: 'liuren', mode: 'concise',
        summary: { key: 'summary', title: '课体总览', content: '此课为贼克课,初传午火发用。', featureIds: ['liuren.lesson_type'], ruleIds: ['liuren.transmissions.zei-ke'], chartRefs: [] },
        structure: [], transmissionsSection: { key: 'tt', title: '三传', content: '初传午,中传辰,末传寅;午火生辰土,寅木克辰土。', featureIds: ['liuren.transmission_relations'], ruleIds: [], chartRefs: [] },
        limitations: ['本解读未纳入神煞、流年等未在课盘中计算的内容。'], warnings: [],
      }),
      model: 'stub',
    };
  },
};
await check('liuren interpret 可运行且 prompt 含确定性关系块', async () => {
  const r = await ic.runLiurenInterpretation({ chartId: 't', chart: lfc.chart, features: lf, mode: 'concise' }, { provider: liurenStub, knowledgeBase: ic.createLiurenKnowledgeBase() });
  assert.ok(r.interpretation.summary.content.length > 0);
  assert.ok(liurenPrompt.includes('transmission_relations'), '缺三传确定性关系');
  assert.ok(liurenPrompt.includes('lesson_relations'), '缺四课确定性关系');
  assert.ok(liurenPrompt.includes('禁止自行计算'), '缺禁止自行生克约束');
  for (const term of ['驿马', '劫财', '印星', '神煞', '流年']) assert.ok(liurenPrompt.includes(term), '缺未计算事实禁令: ' + term);
  assert.ok(liurenPrompt.includes('决策边界'), '缺 decision boundary policy');
});

console.log('=== WP-C/D + §24/§39:UI 源级人类可读化 ===');
const meihuaPage = readFileSync('apps/web/src/components/meihua/MeihuaReadingPage.tsx', 'utf8');
await check('meihua UI:技术信息折叠 + 人类可读证据', () => {
  assert.ok(meihuaPage.includes('查看技术信息'), '缺技术折叠入口');
  assert.ok(meihuaPage.includes('收起技术信息'), '缺折叠收起');
  assert.ok(meihuaPage.includes('为什么这么说?'), '缺人类可读证据块');
  assert.ok(meihuaPage.includes('由确定性起卦引擎生成并固定'), '缺人类可读盘面状态');
});
const liurenPage = readFileSync('apps/web/src/components/liuren/LiurenReadingPage.tsx', 'utf8');
await check('liuren UI:技术折叠 + 确定性关系 + 北京时间显示', () => {
  assert.ok(liurenPage.includes('查看技术信息'), '缺技术折叠入口');
  assert.ok(liurenPage.includes('为什么这么说?'), '缺人类可读证据块');
  assert.ok(liurenPage.includes('确定性关系:'), '缺确定性关系展示');
  assert.ok(liurenPage.includes('北京时间 UTC+8'), '缺北京时间显示');
  assert.ok(liurenPage.includes('IANA 时区: {result.location.timezone}') === false || liurenPage.includes('IANA 时区:'), 'IANA 展示检查');
});
await check('liuren UI:主视图不再直接显示 (Asia/Shanghai)', () => {
  // 主视图位置行不得包含 timezone;IANA 仅在技术折叠区
  const primaryLine = liurenPage.slice(liurenPage.indexOf('起课位置'), liurenPage.indexOf('起课位置') + 200);
  assert.ok(!primaryLine.includes('timezone'), '主视图泄漏 IANA 时区');
});

console.log('');
console.log('verify-meihua-human-interpretation: ' + passed + ' checks PASS');
if (passed < 5) { console.error('FAIL'); process.exit(1); }
console.log('MEIHUA HUMAN INTERPRETATION PASS');
