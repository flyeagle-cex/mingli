/**
 * verify-stage6k-topic-router.mjs(Stage 6-K,WP-A/B,§6-11)
 * - routeTopic 中文别名矩阵(§8);
 * - Method Capabilities(§9-10);
 * - Fact Contract(§51-55);
 * - timing 能力边界(§10/§36/§76)。
 * 用法:node scripts/verify-stage6k-topic-router.mjs(需先 build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const { routeTopic, parseTopicId, isTimingQuestion, timingBoundaryMessage, METHOD_CAPABILITIES, methodSupportsTopic, methodHasCapability, buildBaziFactContract, buildLiurenFactContract, buildMeihuaFactContract } = ic;

console.log('=== §8:Topic Router 中文别名矩阵 ===');
const MATRIX = [
  ['帮我看看学业', 'study'], ['最近考试怎么样', 'study'], ['考研运如何', 'study'],
  ['看看工作', 'career'], ['适合什么职业', 'career'], ['事业怎么样', 'career'],
  ['看看财运', 'wealth'], ['最近收入如何', 'wealth'],
  ['帮我判断姻缘', 'relationship'], ['最近感情怎么样', 'relationship'], ['对象什么时候出现', 'relationship'],
  ['整体讲讲', 'general'], ['这个盘怎么样', 'general'],
];
for (const [q, want] of MATRIX) {
  await check(q + ' → ' + want, () => {
    assert.equal(routeTopic(q), want);
  });
}
await check('parseTopicId:合法 id 通过,非法回退 general', () => {
  assert.equal(parseTopicId('study'), 'study');
  assert.equal(parseTopicId('nonsense'), 'general');
  assert.equal(parseTopicId(undefined), 'general');
});

console.log('=== §9:Method Capabilities ===');
await check('三 Method 全支持 5 topics', () => {
  for (const m of ['bazi', 'liuren', 'meihua']) {
    for (const t of ['general', 'study', 'career', 'wealth', 'relationship']) {
      assert.equal(methodSupportsTopic(m, t), true, m + '.' + t);
    }
  }
});
await check('子能力注册(§9):bazi dayun/transit true,timing false', () => {
  assert.equal(methodHasCapability('bazi', 'dayun'), true);
  assert.equal(methodHasCapability('bazi', 'transit'), true);
  assert.equal(methodHasCapability('bazi', 'timing'), false);
  assert.equal(methodHasCapability('bazi', 'shensha'), false);
});
await check('子能力注册:liuren liuqin/generals/xunkong true,timing false', () => {
  assert.equal(methodHasCapability('liuren', 'liuqin'), true);
  assert.equal(methodHasCapability('liuren', 'generals'), true);
  assert.equal(methodHasCapability('liuren', 'xunkong'), true);
  assert.equal(methodHasCapability('liuren', 'timing'), false);
  assert.equal(methodHasCapability('liuren', 'dayun'), false);
});
await check('子能力注册:meihua 全部子能力 false', () => {
  for (const k of ['timing', 'shensha', 'liuqin', 'dayun', 'transit', 'xunkong', 'generals']) {
    assert.equal(methodHasCapability('meihua', k), false, k);
  }
});

console.log('=== §10/§36/§76:timing 能力边界 ===');
for (const q of ['我什么时候结婚?', '哪年能发财?', '什么时候考试顺利?', '多久能升职?']) {
  await check('timing: ' + q, () => {
    assert.equal(isTimingQuestion(q), true);
    const msg = timingBoundaryMessage(q);
    assert.ok(msg.includes('当前版本没有计算足以支持具体时间/应期判断的确定性特征'), msg);
  });
}
await check('非 timing 问题不拦截', () => {
  for (const q of ['帮我看学业', '本卦什么意思', '三传为什么这样取']) assert.equal(isTimingQuestion(q), false, q);
});

console.log('=== §51-54:Fact Contract ===');
await check('bazi fact contract:十神/五行 allowed,格局/喜用神 notAvailable', () => {
  const fc = buildBaziFactContract({
    dayMaster: { stem: '辛', element: 'metal', yinYang: 'yin' }, fourPillars: { year: { stem: '甲', branch: '子' }, month: { stem: '乙', branch: '丑' }, day: { stem: '辛', branch: '酉' }, hour: { stem: '丙', branch: '申' } }, fiveElementCounts: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 }, elementPresence: ['wood'], yinYangBalance: { yang: 1, yin: 3 }, tenGods: { year: '正财', month: '偏财', day: '比肩', hour: '正官' }, monthBranch: '丑', monthBranchElement: 'earth', season: 'winter', dayun: undefined, featureIds: [],
  });
  assert.ok(fc.allowed.some((x) => x.includes('十神')));
  assert.ok(fc.notAvailable.some((x) => x.includes('格局')));
  assert.ok(fc.notAvailable.some((x) => x.includes('喜用神')));
  assert.ok(fc.notAvailable.some((x) => x.includes('强弱')));
});
await check('liuren fact contract:六亲/旬空 allowed,timing notAvailable', () => {
  const fc = buildLiurenFactContract({ featureIds: [], liuqin: { dayStemElement: 'metal', transmissions: [], lessons: [] }, xunkong: { xunStart: '子', voidBranches: ['戌', '亥'], initialVoid: false, middleVoid: false, finalVoid: false }, transmissionGenerals: [] });
  assert.ok(fc.allowed.some((x) => x.includes('六亲')));
  assert.ok(fc.allowed.some((x) => x.includes('旬空')));
  assert.ok(fc.notAvailable.some((x) => x.includes('应期')));
});
await check('meihua fact contract:外应/应期 notAvailable', () => {
  const fc = buildMeihuaFactContract();
  assert.ok(fc.notAvailable.some((x) => x.includes('外应')));
  assert.ok(fc.notAvailable.some((x) => x.includes('应期')));
});

console.log('');
console.log('verify-stage6k-topic-router: ' + passed + ' checks PASS');
if (passed < 25) { console.error('FAIL'); process.exit(1); }
console.log('TOPIC ROUTER PASS');
