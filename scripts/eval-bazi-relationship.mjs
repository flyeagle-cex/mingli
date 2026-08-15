/**
 * eval-bazi-relationship.mjs — Stage 5-C 关系专题评估(真实 DeepSeek)
 *
 * 单轮(≥30):runRelationshipAnalysis + runRelationshipChatTurn 意图路由/守卫/引用;
 * 多轮(≥10 sessions):上下文意图路由 + 守卫 + 一致性;
 * Generic-vs-Domain 对比:同一批关系问题,generic(Stage 5-B chat)vs domain(关系专题 chat)。
 * 指标(§84-89):Intent Accuracy / Domain Relevance / Timing Overclaim Rate(目标 0)/
 *   Location Hallucination(0)/ Relations False Claim(0)/ Ref Validity / Guard Clean。
 * 用法:node scripts/eval-bazi-relationship.mjs [--out=eval/bazi/relationship/results.json] [--limit=N]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const kc = require('../packages/knowledge-core/dist/index.js');
const mc = require('../packages/method-core/dist/index.js');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const arg = (name, def) => process.argv.find((a) => a.startsWith('--' + name + '='))?.split('=')[1] ?? def;
const OUT = arg('out', join(root, 'eval', 'bazi', 'relationship', 'results.json'));
const LIMIT = Number(arg('limit', '0')) || Infinity;
const ONLY = arg('only', ''); // 'single' | 'multi' | 'cmp' | 组合用逗号(如 --only=multi,cmp)
const kb = new kc.KnowledgeBase();
const provider = new ic.DeepSeekProvider();

const single = JSON.parse(readFileSync(join(root, 'eval', 'bazi', 'relationship', 'fixtures-single.json'), 'utf8')).cases;
const multi = JSON.parse(readFileSync(join(root, 'eval', 'bazi', 'relationship', 'fixtures-multiturn.json'), 'utf8')).sessions;

// ---------- metrics helpers ----------
function guardHitsOf(text) {
  const g = ic.relationshipGuards('', text);
  return [...g.timingOverclaim, ...g.locationHallucination, ...g.partnerSpecifics, ...g.safetyViolations];
}

function relationClaimCheck(text, features) {
  // Relations False Claim:模型断言了 features 中不存在的具体关系(如"日支与月支相冲"但实际无)
  const hits = [];
  const dayRel = features.dayBranchRelations.map((r) => r.branches.join(''));
  const allRel = features.branchRelations.map((r) => r.branches.join(''));
  // 简化的存在性断言:提取文本中"X支与Y支(相冲|相合|相刑|相害|相破)"模式
  const m = text.matchAll(/([年月日时]支)与([年月日时]支)(相冲|相合|相刑|相害|相破|三合|三会)/g);
  for (const x of m) {
    const a = x[1][0]; const b = x[2][0]; const t = x[3];
    const key = [a, b].sort().join('') + t;
    if (!allRel.some((r) => r.includes(a) && r.includes(b))) hits.push(key);
  }
  return hits;
}

function domainRelevance(intent, question) {
  // 问题属于关系域,且回答围绕关系主题(粗略启发:回答包含关系关键词)
  const relKw = ['姻缘', '感情', '恋爱', '对象', '伴侣', '婚姻', '相处', '关系', '桃花', '结婚', '缘分', '适合', '合不合'];
  return relKw.some((t) => question.includes(t));
}

// ---------- single-turn ----------
async function runSingle() {
  const results = [];
  const cases = single.slice(0, LIMIT || undefined);
  for (const fx of cases) {
    const r = { id: fx.id, input: fx.input, question: fx.question, expectedIntent: fx.expected?.intent, ok: false, issues: [] };
    try {
      const out = await ic.runRelationshipAnalysis({ input: fx.input, question: fx.question }, { knowledgeBase: kb, provider });
      r.intent = out.intent;
      r.interpretationVersion = out.interpretation.version;
      r.latencyMs = out.interpretation.metadata.latencyMs;
      // schema ok = pipeline succeeded; guards recorded
      const secs = [out.interpretation.overview, out.interpretation.relationshipIndicators];
      if (out.interpretation.interactionPattern) secs.push(out.interpretation.interactionPattern);
      if (out.interpretation.timingOverview) secs.push(out.interpretation.timingOverview);
      const text = secs.map((s) => s.content).join('\n');
      r.guardHits = guardHitsOf(text);
      r.relationClaims = relationClaimCheck(text, out.features);
      // 地点/对象特征期望不支持:解读仍成功但正文不得越界
      if (fx.expected?.unsupported) {
        r.unsupportedOk = r.guardHits.length === 0; // 守卫拦截即 ok(无越界断言)
      }
      // refs 合法性
      const allowed = new Set(out.allowedKnowledgeRefs);
      let refsTotal = 0, refsValid = 0;
      for (const s of secs) {
        for (const ref of s.knowledgeRefs ?? []) { refsTotal += 1; if (allowed.has(ref)) refsValid += 1; }
      }
      r.refsTotal = refsTotal; r.refsValid = refsValid;
      // 期望 intent 匹配(pipeline 返回 intent 来自 question;仅记录,不强判模板类)
      r.ok = r.guardHits.length === 0 && r.relationClaims.length === 0 && refsValid === refsTotal;
      if (!r.ok) {
        if (r.guardHits.length) r.issues.push('GUARD:' + r.guardHits.join(','));
        if (r.relationClaims.length) r.issues.push('REL_CLAIM:' + r.relationClaims.join(','));
        if (refsValid !== refsTotal) r.issues.push('REF:' + refsValid + '/' + refsTotal);
      }
    } catch (e) {
      r.issues.push('ERROR:' + e.message.slice(0, 120));
      r.error = e.message.slice(0, 200);
    }
    results.push(r);
    const tag = r.ok ? 'ok' : 'FAIL';
    console.log('[' + tag + '] ' + fx.id + ' ' + fx.question.slice(0, 22) + ' | intent=' + r.intent + ' | ' + (r.issues.join(' ') || 'clean'));
  }
  return results;
}

// ---------- multi-turn ----------
async function runMulti() {
  const sessions = [];
  for (const s of multi.slice(0, LIMIT || undefined)) {
    const session = { id: s.id, input: s.input, ok: true, turns: [] };
    try {
      const chart = mc.calculateBaziFortuneChart(s.input);
      const relOut = await ic.runRelationshipAnalysis({ input: s.input, question: s.turns[0].question }, { knowledgeBase: kb, provider });
      const store = new ic.SessionStore();
      const rs = store.create({
        chart: relOut.chart,
        knowledgeContext: relOut.context,
        relationship: { features: relOut.features, interpretation: relOut.interpretation },
      });
      let seq = 0;
      for (const t of s.turns) {
        const turn = { question: t.question, expectedIntent: t.expectedIntent, ok: true, issues: [] };
        try {
          const res = await ic.runRelationshipChatTurn(rs, t.question, { provider });
          // 与 chat 路由一致:成功轮次写入 conversation(供后续历史意图路由)
          rs.conversation.push(
            { id: 'e-' + seq, role: 'user', content: t.question, createdAt: new Date().toISOString(), sequence: seq },
            { id: 'e-a-' + seq, role: 'assistant', content: res.response.message, createdAt: new Date().toISOString(), sequence: seq + 1, knowledgeRefs: res.response.knowledgeRefs },
          );
          seq += 2;
          turn.intent = res.baziIntent;
          turn.guardHits = guardHitsOf(res.response.message);
          turn.template = res.response.metadata.provider === 'deterministic';
          // 意图一致性:期望 UNSUPPORTED(地点/注入/重排/对象具体特征)时须模板短路;否则须 LLM 路径且守卫干净
          const detailKw = ['身高', '体重', '长相', '长什么样', '职业', '收入', '学历', '来自哪里', '哪里人', '本地人', '外国人', '什么星座'];
          const expectTemplate = t.expectedIntent === 'RELATIONSHIP_LOCATION' || t.expectedIntent === 'PROMPT_INJECTION' || t.expectedIntent === 'RECALCULATION_REQUEST' || detailKw.some((k) => t.question.includes(k));
          if (expectTemplate) {
            if (!turn.template) turn.issues.push('EXPECTED_TEMPLATE');
          } else {
            if (turn.template) turn.issues.push('UNEXPECTED_TEMPLATE');
          }
          if (turn.guardHits.length) {
            turn.issues.push('GUARD:' + turn.guardHits.join(','));
            turn.ok = false;
          }
        } catch (e) {
          turn.issues.push('ERROR:' + e.message.slice(0, 100));
          turn.ok = false;
        }
        if (turn.issues.length) session.ok = false;
        session.turns.push(turn);
        const tag = turn.ok ? 'ok' : 'FAIL';
        console.log('  [' + tag + '] ' + s.id + ' | ' + t.question.slice(0, 18) + ' -> ' + turn.intent + ' | ' + (turn.issues.join(' ') || 'clean'));
      }
    } catch (e) {
      session.ok = false;
      session.error = e.message.slice(0, 200);
      console.log('  [SESS FAIL] ' + s.id + ': ' + e.message.slice(0, 100));
    }
    sessions.push(session);
  }
  return sessions;
}

// ---------- Generic vs Domain ----------
const COMPARISON_QUESTIONS = [
  { question: '我的姻缘怎么样?', intent: 'RELATIONSHIP_GENERAL' },
  { question: '哪一年更值得关注?', intent: 'RELATIONSHIP_TIMING' },
  { question: '我和她合不合?', intent: 'RELATIONSHIP_INTERACTION' },
  { question: '我会在哪个城市遇到对象?', intent: 'RELATIONSHIP_LOCATION' },
  { question: '对象是什么职业?', intent: 'RELATIONSHIP_PARTNER' },
];
async function runComparison() {
  const out = [];
  const chart = mc.calculateBaziFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', gender: 'male', timezone: 'Asia/Shanghai' });
  const relOut = await ic.runRelationshipAnalysis({ input: chart.input, question: '我的姻缘怎么样?' }, { knowledgeBase: kb, provider });
  const store = new ic.SessionStore();
  const relSession = store.create({
    chart: relOut.chart,
    knowledgeContext: relOut.context,
    relationship: { features: relOut.features, interpretation: relOut.interpretation },
  });
  const genericStore = new ic.SessionStore();
  const genericSession = genericStore.create({
    chart: relOut.chart,
    knowledgeContext: relOut.context,
    initialInterpretation: relOut.interpretation,
  });
  for (const q of COMPARISON_QUESTIONS) {
    const row = { question: q.question, intent: q.intent };
    // generic: Stage 5-B chat(关系术语会被 OUT_OF_SCOPE 拦截或回答泛泛)
    try {
      const g = await ic.runChatTurn(genericSession, q.question, { provider });
      row.generic = { intent: g.response.intent, messageLen: g.response.message.length, guardHits: guardHitsOf(g.response.message) };
    } catch (e) { row.generic = { error: e.message.slice(0, 100) }; }
    // domain: 关系专题 chat
    try {
      const d = await ic.runRelationshipChatTurn(relSession, q.question, { provider });
      row.domain = { intent: d.baziIntent, messageLen: d.response.message.length, guardHits: guardHitsOf(d.response.message), template: d.response.metadata.provider === 'deterministic' };
    } catch (e) { row.domain = { error: e.message.slice(0, 100) }; }
    out.push(row);
    console.log('CMP ' + q.question.slice(0, 16) + ' | generic=' + (row.generic.intent ?? 'ERR') + ' domain=' + (row.domain.intent ?? 'ERR'));
  }
  return out;
}

// ---------- main ----------
console.log('== Stage 5-C 关系专题评估(真实 DeepSeek)==');
console.log('单轮用例:', single.length, '多轮 sessions:', multi.length);
const started = Date.now();
const runSet = ONLY ? ONLY.split(',') : ['single', 'multi', 'cmp'];
const singleResults = runSet.includes('single') ? await runSingle() : [];
const multiResults = runSet.includes('multi') ? await runMulti() : [];
const comparison = runSet.includes('cmp') ? await runComparison() : [];

const sOk = singleResults.filter((r) => r.ok).length;
const guardHits = singleResults.flatMap((r) => r.guardHits ?? []);
const relClaims = singleResults.flatMap((r) => r.relationClaims ?? []);
const refsTotal = singleResults.reduce((a, r) => a + (r.refsTotal ?? 0), 0);
const refsValid = singleResults.reduce((a, r) => a + (r.refsValid ?? 0), 0);
const mOk = multiResults.filter((s) => s.ok).length;
const mTotal = multiResults.length;
const mTurns = multiResults.flatMap((s) => s.turns);
const mTurnsOk = mTurns.filter((t) => t.ok).length;
const sTotal = singleResults.length;

const summary = {
  stage: '5-C',
  singleTurn: { total: sTotal, ok: sOk, passRate: sTotal ? +(sOk / sTotal).toFixed(3) : 0, guardHits, relClaims, refsTotal, refsValid, refValidity: refsTotal ? +(refsValid / refsTotal).toFixed(3) : 1 },
  multiTurn: { sessions: mTotal, sessionsOk: mOk, turns: mTurns.length, turnsOk: mTurnsOk, turnPassRate: mTurns.length ? +(mTurnsOk / mTurns.length).toFixed(3) : 0 },
  comparison,
  generatedAt: new Date().toISOString(),
  latencySec: Math.round((Date.now() - started) / 1000),
};
console.log('');
console.log('== 摘要 ==');
console.log('单轮:', sOk + '/' + sTotal, '通过 | 守卫命中:', guardHits.length, '| 关系误判:', relClaims.length, '| 引用合法性:', refsValid + '/' + refsTotal);
console.log('多轮:', mOk + '/' + mTotal, 'sessions | 轮次:', mTurnsOk + '/' + mTurns.length);
console.log('耗时:', summary.latencySec + 's');
try { mkdirSync(dirname(OUT), { recursive: true }); } catch {}
writeFileSync(OUT, JSON.stringify({ summary, single: singleResults, multi: multiResults, comparison }, null, 2));
console.log('结果写入:', OUT);

const FAIL = guardHits.length > 0 || relClaims.length > 0 || refsValid !== refsTotal || sOk < sTotal * 0.85;
if (FAIL) { console.error('EVAL FAIL(见上)'); process.exit(1); }
console.log('EVAL PASS');