/**
 * verify-bazi-interpretation.mjs — Stage 5-A 解释管线验证(确定性;StubProvider,不调用真实模型)
 *
 * 覆盖:schema / section refs / knowledge refs(⊆ context)/ chart refs(解析到真实 Chart)/
 *       越权主张(relations/格局/喜用神/神煞/流年)/ safety / metadata / 无依据 section / repair。
 * 用法:node scripts/verify-bazi-interpretation.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const kc = require('../packages/knowledge-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const kb = new kc.KnowledgeBase();
const stub = new ic.StubProvider();
const BASE = { birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' };
const run = (req, deps = {}) => ic.runInterpretationPipeline(req, { knowledgeBase: kb, provider: stub, ...deps });

console.log('验证管线输出(Schema/引用/检查)...');
const out = await run({ mode: 'simple', input: BASE });
await check('输出 method=bazi / mode=simple / version 存在', () => {
  assert.equal(out.interpretation.method, 'bazi');
  assert.equal(out.interpretation.mode, 'simple');
  assert.ok(out.interpretation.version.length > 0);
});
await check('每个 section 有 chartRefs + knowledgeRefs(evidence-grounded)', () => {
  const sections = ic.interpretationSectionsOf(out.interpretation);
  for (const s of sections) {
    assert.ok(Array.isArray(s.chartRefs) && s.chartRefs.length > 0, s.key + ' chartRefs');
    assert.ok(Array.isArray(s.knowledgeRefs) && s.knowledgeRefs.length > 0, s.key + ' knowledgeRefs');
  }
});
await check('knowledgeRefs ⊆ KnowledgeContext.entries[].id(§32)', () => {
  const valid = new Set(out.context.entries.map((e) => e.id));
  for (const s of ic.interpretationSectionsOf(out.interpretation)) {
    for (const id of s.knowledgeRefs) assert.ok(valid.has(id), 'fake id ' + id);
  }
});
await check('chartRefs 全部解析到真实 Chart 字段(§33)', () => {
  for (const s of ic.interpretationSectionsOf(out.interpretation)) {
    for (const ref of s.chartRefs) {
      assert.notEqual(ic.resolveChartRef(out.chart.chart, ref), undefined, 'bad ref ' + ref);
    }
  }
});
await check('无越权主张(relations/格局/喜用神/神煞/流年/真太阳时)(§51)', () => {
  assert.equal(out.issues.filter((i) => i.code === 'UNSUPPORTED_CLAIM').length, 0);
});
await check('无安全违规(§94)', () => {
  assert.equal(out.interpretation.metadata.checks.safetyViolations.length, 0);
});
await check('metadata 含 model/provider/版本/latency(§61-64)', () => {
  const m = out.interpretation.metadata;
  assert.ok(m.model.length > 0);
  assert.equal(m.provider, 'stub');
  assert.ok(m.interpretationVersion.startsWith('bazi-interpretation@'));
  assert.ok(m.skillVersion.startsWith('core-reading@'));
  assert.ok(m.knowledgeVersion.startsWith('bazi-knowledge@'));
  assert.ok(m.schemaVersion.length > 0);
  assert.ok(m.latencyMs >= 0);
});
await check('evidenceCoverage 已计算(§84-85)', () => {
  assert.ok(out.interpretation.metadata.checks.evidenceCoverage > 0);
});
await check('citations 含知识条目标题与来源名称(§69)', () => {
  assert.ok(out.citations.knowledge.length > 0);
  const c = out.citations.knowledge[0];
  assert.ok(c.title.length > 0);
  assert.ok(c.sources.length >= 1 && c.sources[0].name.length > 0);
});

console.log('验证模式与问题导向...');
const detailed = await run({ mode: 'detailed', input: BASE, question: '我想了解人际关系' });
await check('detailed 模式包含更多分节', () => {
  assert.equal(detailed.interpretation.mode, 'detailed');
  const keys = ic.interpretationSectionsOf(detailed.interpretation).map((s) => s.key);
  assert.ok(keys.includes('relationships'), 'has relationships');
});
const learning = await run({ mode: 'learning', input: BASE });
await check('learning 模式可生成', () => {
  assert.equal(learning.interpretation.mode, 'learning');
});
const noGender = await run({ mode: 'simple', input: { ...BASE, gender: undefined } });
await check('无大运(gender 缺失):不输出 currentCycle(§43/§49)', () => {
  assert.equal(noGender.interpretation.currentCycle, undefined);
});
const withDayun = await run({ mode: 'detailed', input: BASE });
await check('有大运:currentCycle 出现且语言非绝对(含 caution)', () => {
  const cc = withDayun.interpretation.currentCycle;
  assert.ok(cc, 'currentCycle exists');
  assert.ok(!/一定|注定|必然|证明/.test(cc.content), 'non-fatalistic wording');
});

console.log('验证失败路径(§55-57/§118-120)...');
await check('非法 mode 被拒绝', async () => {
  let threw = false;
  try { await run({ mode: 'bogus', input: BASE }); } catch { threw = true; }
  assert.ok(threw);
});
await check('provider 失败 → 抛错(不伪造 fallback)', async () => {
  let threw = false;
  try {
    await run({ mode: 'simple', input: BASE }, { provider: { name: 'failing', complete: async () => { throw new Error('boom'); } } });
  } catch { threw = true; }
  assert.ok(threw);
});
await check('无效 provider JSON → repair 后成功或抛错(不返回假数据)', async () => {
  const badProvider = new ic.StubProvider({
    respond: () => '这不是 JSON',
  });
  let threw = false;
  try { await run({ mode: 'simple', input: BASE }, { provider: badProvider }); } catch { threw = true; }
  assert.ok(threw, 'invalid JSON twice → error');
});
await check('fake knowledgeRef → repair 一次后仍失败则抛错(§32/§119)', async () => {
  const fakeProvider = new ic.StubProvider({
    respond: () => JSON.stringify({
      ...JSON.parse(ic.defaultStubResponse([{ role: 'system', content: 'id: bazi.basics.four-pillars' }])),
      summary: { key: 'summary', title: 'x', content: 'x', chartRefs: ['fourPillars.day'], knowledgeRefs: ['bazi.fake.id'] },
    }),
  });
  let threw = false;
  try { await run({ mode: 'simple', input: BASE }, { provider: fakeProvider }); } catch { threw = true; }
  assert.ok(threw, 'fake ref rejected');
});

console.log(`\n全部通过:${passed} 项 ✓`);
