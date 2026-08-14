/**
 * verify-bazi-knowledge.mjs — Stage 4 知识层验证
 *
 * 覆盖:Entry Schema / 唯一 ID / 来源引用(BLOCKED 拒绝)/ 状态合法 /
 *       tags 合法 / Mapping 场景(五行5、十神10、四柱、大运)/ 检索(by id/topic/tags)/
 *       KnowledgeContext / 覆盖率 / 未知值非致命。
 * 用法:node scripts/verify-bazi-knowledge.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const kc = require('../packages/knowledge-core/dist/index.js');
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const kb = new kc.KnowledgeBase();
const VALID_STATUS = ['verified', 'reviewed', 'draft', 'blocked'];
const VALID_SOURCE_STATUS = ['APPROVED', 'RESEARCH_ONLY', 'BLOCKED', 'UNKNOWN'];
const TEN_GOD_KEYS = ['bijian','jiecai','shishen','shangguan','piancai','zhengcai','qisha','zhengguan','pianyin','zhengyin'];
const WUXING_KEYS = ['wood','fire','earth','metal','water'];

console.log('验证加载与 Schema...');
await check('知识条目 ≥40 REVIEWED/VERIFIED', () => {
  const n = [...kb.entries.values()].filter((e) => e.status === 'verified' || e.status === 'reviewed').length;
  assert.ok(n >= 40, `got ${n}`);
});
await check('每个 entry:id 唯一 / method=bazi / title/summary 非空 / status 合法', () => {
  const ids = new Set();
  for (const e of kb.entries.values()) {
    assert.ok(!ids.has(e.id), 'dup id ' + e.id);
    ids.add(e.id);
    assert.equal(e.method, 'bazi');
    assert.ok(e.title.length > 0);
    assert.ok(e.summary.length > 0);
    assert.ok(VALID_STATUS.includes(e.status), 'status ' + e.status);
    assert.ok(Array.isArray(e.tags));
  }
});
await check('每个 entry 至少 1 个 source,且 source 存在于 Registry', () => {
  for (const e of kb.entries.values()) {
    assert.ok(e.sources.length >= 1, e.id + ' no source');
    for (const s of e.sources) assert.ok(kb.getSource(s), e.id + ' -> missing source ' + s);
  }
});
await check('APPROVED/REVIEWED/VERIFIED entry 不得引用 BLOCKED source', () => {
  for (const e of kb.entries.values()) {
    if (e.status === 'draft' || e.status === 'blocked') continue;
    for (const s of e.sources) {
      const src = kb.getSource(s);
      assert.ok(src && src.status !== 'BLOCKED', e.id + ' -> BLOCKED source ' + s);
    }
  }
});
await check('Source Registry 唯一 ID + 合法状态', () => {
  const ids = new Set();
  for (const s of kb.sources.values()) {
    assert.ok(!ids.has(s.id));
    ids.add(s.id);
    assert.ok(VALID_SOURCE_STATUS.includes(s.status), s.id + ' status ' + s.status);
    assert.ok(s.license.length > 0);
  }
});
await check('RESEARCH_ONLY 来源未被任何正式条目引用', () => {
  for (const e of kb.entries.values()) {
    for (const s of e.sources) {
      const src = kb.getSource(s);
      assert.ok(src && src.status !== 'RESEARCH_ONLY', e.id + ' 引用了 RESEARCH_ONLY ' + s);
    }
  }
});

console.log('验证覆盖率(§41)...');
await check('五行 5/5、十神 10/10、天干 10/10、地支 12/12、大运基础', () => {
  const cov = kc.coverageOf(kb);
  assert.equal(cov.wuxing, '5/5');
  assert.equal(cov.shishen, '10/10');
  assert.equal(cov.stems, '10/10');
  assert.equal(cov.branches, '12/12');
  assert.equal(cov.dayun, '5/5');
  for (const key of WUXING_KEYS) assert.ok(kb.getKnowledgeById('bazi.wuxing.' + key), key);
  for (const key of TEN_GOD_KEYS) assert.ok(kb.getKnowledgeById('bazi.shishen.' + key), key);
});

console.log('验证 Mapping 场景(§63)...');
await check('Scenario 1:正官 → bazi.shishen.zhengguan', () => {
  const chart = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }).chart;
  // 强制构造含正官的盘
  const fake = { ...chart, tenGods: ['正官', '正印', '比肩', '伤官'] };
  const { refs } = kc.mapChartToKnowledgeRefs(fake);
  assert.ok(refs.some((r) => r.id === 'bazi.shishen.zhengguan' && r.reason.includes('正官')));
});
await check('Scenario 2:五行木存在 → bazi.wuxing.wood', () => {
  const chart = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }).chart;
  const { refs } = kc.mapChartToKnowledgeRefs(chart);
  const dist = chart.fiveElements?.distribution ?? {};
  for (const el of WUXING_KEYS) {
    if ((dist[el] ?? 0) > 0) assert.ok(refs.some((r) => r.id === 'bazi.wuxing.' + el), 'missing wuxing.' + el);
    else assert.ok(!refs.some((r) => r.id === 'bazi.wuxing.' + el), 'unexpected wuxing.' + el);
  }
});
await check('Scenario 3:Dayun → direction/start/cycles 基础映射', () => {
  const chart = mc.calculateBaziFortuneChart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male', timezone: 'Asia/Shanghai' }).chart;
  const { refs } = kc.mapChartToKnowledgeRefs(chart);
  assert.ok(refs.some((r) => r.id === 'bazi.dayun.direction'));
  assert.ok(refs.some((r) => r.id === 'bazi.dayun.start'));
  assert.ok(refs.some((r) => r.id === 'bazi.dayun.cycles'));
});
await check('未知十神值 → warning 而非 fatal', () => {
  const chart = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai' }).chart;
  const { refs, warnings } = kc.mapChartToKnowledgeRefs({ ...chart, tenGods: ['未知十神'] });
  assert.ok(warnings.some((w) => w.includes('knowledge coverage missing')));
  assert.ok(Array.isArray(refs));
});

console.log('验证检索与 Context...');
await check('getKnowledgeById / getKnowledgeByIds', () => {
  assert.equal(kb.getKnowledgeById('bazi.wuxing.wood')?.title, '五行·木');
  assert.equal(kb.getKnowledgeByIds(['bazi.wuxing.wood', 'bazi.shishen.zhengguan']).length, 2);
});
await check('searchKnowledge by topic / tags / method', () => {
  assert.ok(kb.searchKnowledge({ topic: 'dayun' }).length >= 5);
  assert.ok(kb.searchKnowledge({ tags: ['五行'] }).length >= 5);
  assert.equal(kb.searchKnowledge({ method: 'bazi' }).length, kb.entries.size);
});
await check('KnowledgeContext 生成:含 chartReferences/entries/sources/coverage/warnings', () => {
  const chart = mc.calculateBaziFortuneChart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male', timezone: 'Asia/Shanghai' }).chart;
  const ctx = kc.buildKnowledgeContext(kb, chart);
  assert.equal(ctx.method, 'bazi');
  assert.ok(ctx.chartReferences.length > 0);
  assert.ok(ctx.entries.length > 0 && ctx.entries.length <= 12);
  assert.ok(ctx.sources.length > 0);
  assert.ok(Object.keys(ctx.coverage).length > 0);
  assert.ok(Array.isArray(ctx.warnings));
});
await check('KnowledgeContext 每个引用可解释(reason 非空)', () => {
  const chart = mc.calculateBaziFortuneChart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male', timezone: 'Asia/Shanghai' }).chart;
  const ctx = kc.buildKnowledgeContext(kb, chart);
  for (const r of ctx.chartReferences) assert.ok(r.reason.length > 0, r.id);
});
await check('Context 条目默认排除 DRAFT(§92)', () => {
  // 临时 DRAFT 条目
  const chart = mc.calculateBaziFortuneChart({ birthDate: '1990-06-15', birthTime: '09:00', gender: 'male', timezone: 'Asia/Shanghai' }).chart;
  const ctx = kc.buildKnowledgeContext(kb, chart);
  for (const e of ctx.entries) assert.notEqual(e.status, 'draft');
});

console.log(`\n全部通过:${passed} 项 ✓`);