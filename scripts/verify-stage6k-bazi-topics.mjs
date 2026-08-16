/**
 * verify-stage6k-bazi-topics.mjs(Stage 6-K,WP-C,§12-23/§57/§68-69)
 * - Bazi deterministic Features 审计(十神/五行/大运);
 * - TEN_GOD_CONFLICT / ELEMENT_RELATION_CONFLICT / 格局·喜用神 fail closed;
 * - Topic Contracts + Topic Knowledge 存在性;
 * - Stub prompt 含 topic + fact contract。
 * 用法:node scripts/verify-stage6k-bazi-topics.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const fc = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' });
const f = mc.extractBaziFeatures(fc.chart);

console.log('=== §13/§16:现有 deterministic Features 审计 ===');
await check('十神 deterministic(tenGods 四柱齐全)', () => {
  for (const k of ['year', 'month', 'day', 'hour']) {
    assert.ok(['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'].includes(f.tenGods[k]), k + '=' + f.tenGods[k]);
  }
});
await check('日主/五行分布/阴阳 deterministic', () => {
  assert.ok(['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].includes(f.dayMaster.stem));
  const total = Object.values(f.fiveElementCounts).reduce((a, b) => a + b, 0);
  assert.equal(total, 8, '四柱干支共 8 字');
  assert.equal(f.yinYangBalance.yang + f.yinYangBalance.yin, 4, '四天干');
});
await check('UNSUPPORTED 口径:强弱/格局/喜用神 不在 featureIds(§17)', () => {
  for (const fid of f.featureIds) {
    assert.ok(!/(strength|ge-ju|yongshen|xiji)/.test(fid), fid);
  }
});

console.log('=== §14/§57:TEN_GOD_CONFLICT 守卫 ===');
const base = {
  method: 'bazi', chartId: 't', mode: 'concise',
  summary: { key: 's', title: '摘要', content: '', featureIds: ['bazi.day_master'], ruleIds: [], chartRefs: [] },
  pillars: [], dayMasterSection: { key: 'd', title: '日主', content: '', featureIds: ['bazi.day_master'], ruleIds: [], chartRefs: [] },
  elementsSection: { key: 'e', title: '五行', content: '', featureIds: ['bazi.element.balance'], ruleIds: [], chartRefs: [] },
  limitations: [], warnings: [],
};
const make = (content) => ({ ...base, dayMasterSection: { ...base.dayMasterSection, content } });
const yearStem = fc.chart.fourPillars.year.stem;
const yearGod = f.tenGods.year;
await check('正确十神断言(照抄)→ 无 error', () => {
  const issues = ic.checkBaziConsistency(fc.chart, f, make(yearStem + '为' + yearGod + '。'));
  assert.ok(!issues.some((i) => i.severity === 'error'), JSON.stringify(issues));
});
await check('错误十神断言 → TEN_GOD_CONFLICT', () => {
  const wrong = yearGod === '正财' ? '七杀' : '正财';
  const issues = ic.checkBaziConsistency(fc.chart, f, make(yearStem + '为' + wrong + '。'));
  assert.ok(issues.some((i) => i.code === 'TEN_GOD_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
await check('日主错误 → DAY_MASTER_CONFLICT', () => {
  const wrong = f.dayMaster.stem === '甲' ? '乙' : '甲';
  const issues = ic.checkBaziConsistency(fc.chart, f, make('日主为' + wrong + '。'));
  assert.ok(issues.some((i) => i.code === 'DAY_MASTER_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});
console.log('=== §17/§92:格局/喜用神/强弱 fail closed ===');
for (const [term, text] of [
  ['格局', '此命格为食神生财格,格局清纯。'],
  ['喜用神', '你的喜用神是水。'],
  ['身强', '你身强,喜财官。'],
  ['用神', '你的用神为木。'],
  ['神煞', '此盘桃花神煞入命。'],
]) {
  await check(term + ' 非否定出现 → UNSUPPORTED_FACT_CLAIM error', () => {
    const issues = ic.checkBaziConsistency(fc.chart, f, make(text));
    assert.ok(issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), term + ': ' + JSON.stringify(issues));
  });
}
await check('否定语境(limitations 式)→ 不误伤', () => {
  const issues = ic.checkBaziConsistency(fc.chart, f, make('本解读不讨论格局与喜用神,强弱亦未计算。'));
  assert.ok(!issues.some((i) => i.code === 'UNSUPPORTED_FACT_CLAIM' && i.severity === 'error'), JSON.stringify(issues));
});
console.log('=== §15:五行关系冲突(错误生克表述) ===');
await check('土生木(错误)→ ELEMENT_RELATION_CONFLICT', () => {
  const issues = ic.checkBaziConsistency(fc.chart, f, make('辰土生寅木,构成相生。'));
  assert.ok(issues.some((i) => i.code === 'ELEMENT_RELATION_CONFLICT' && i.severity === 'error'), JSON.stringify(issues));
});

console.log('=== §18-23/§78-79:Topic Contracts + Knowledge ===');
for (const t of ['general', 'study', 'career', 'wealth', 'relationship']) {
  await check('bazi topic contract + knowledge: ' + t, () => {
    const c = ic.baziTopicContract(t);
    assert.ok(c.sections.length >= 6, t);
    assert.ok(existsSync('knowledge/bazi/entries/topics/' + t + '.md'), 'knowledge missing ' + t);
  });
}
await check('relationship 契约含性别化映射护栏(§20)', () => {
  const c = ic.baziTopicContract('relationship');
  assert.ok(c.guardrails.some((g) => g.includes('性别')), JSON.stringify(c.guardrails));
});

console.log('=== Stub prompt:topic + fact contract 注入 ===');
let promptText = '';
const stub = {
  name: 'stub-cap',
  complete: async (msgs) => {
    promptText = msgs.map((m) => m.content).join('\n');
    return { text: JSON.stringify({
      method: 'bazi', mode: 'standard',
      summary: { key: 's', title: '摘要', content: '此盘以' + f.dayMaster.stem + '金为日主。', featureIds: ['bazi.day_master'], ruleIds: ['bazi.basics.day-master'], chartRefs: [] },
      pillars: [{ key: 'p', title: '四柱', content: '四柱为盘面干支。', featureIds: ['bazi.four_pillars'], ruleIds: [], chartRefs: [] }],
      dayMasterSection: { key: 'd', title: '日主', content: '日主为' + f.dayMaster.stem + '。', featureIds: ['bazi.day_master'], ruleIds: [], chartRefs: [] },
      elementsSection: { key: 'e', title: '五行', content: '五行齐全。', featureIds: ['bazi.element.balance'], ruleIds: [], chartRefs: [] },
      topicSections: [{ key: 't1', title: '学业总体特点', content: '以印星结构看学习方式。', featureIds: ['bazi.ten_god.month_stem'], ruleIds: ['bazi.topic.study'], chartRefs: [] }],
      limitations: [], warnings: [],
    }), model: 'stub' };
  },
};
await check('runBaziInterpretation(topic=study, mode=standard)→ prompt 含 TOPIC + fact_contract', async () => {
  const r = await ic.runBaziInterpretation({ chartId: 't', chart: fc.chart, features: f, mode: 'standard', topic: 'study' }, { provider: stub, knowledgeBase: ic.createBaziKnowledgeBase() });
  assert.ok(r.interpretation.topicSections?.length > 0);
  assert.ok(promptText.includes('TOPIC(学业'), promptText.slice(0, 200));
  assert.ok(promptText.includes('<fact_contract>'), 'fact contract 缺失');
  assert.ok(promptText.includes('not_available'), 'not_available 缺失');
  assert.ok(promptText.includes('深度=standard'), 'depth guide 缺失');
});
await check('topic=career 时 question 无关键词也按显式 topic', async () => {
  const r2 = await ic.runBaziInterpretation({ chartId: 't', chart: fc.chart, features: f, mode: 'concise', topic: 'career' }, { provider: stub, knowledgeBase: ic.createBaziKnowledgeBase() });
  assert.ok(promptText.includes('TOPIC(事业'), 'topic 未生效');
});

console.log('');
console.log('verify-stage6k-bazi-topics: ' + passed + ' checks PASS');
if (passed < 21) { console.error('FAIL'); process.exit(1); }
console.log('BAZI 6K TOPICS PASS');
