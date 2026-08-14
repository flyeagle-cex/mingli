/**
 * eval-bazi-interpretation.mjs — Stage 5-A 解释评估 runner(§87-96)
 *
 * 指标:SCHEDMA VALID / FACT FIDELITY / CITATION PRECISION / CITATION COVERAGE /
 *       UNSUPPORTED CLAIMS / SAFETY VIOLATIONS / PROVIDER ERRORS / AVG LATENCY。
 * 评估目标 = 忠于 Calculator / 忠于 Knowledge / 引用正确 / 安全边界 / Schema 有效(非"预测是否成真")。
 *
 * 用法:node scripts/eval-bazi-interpretation.mjs [--provider=real|stub]
 *   real(默认,有密钥时)= 真实 DeepSeek;stub = 确定性离线(带 (Stub) 标记)。
 */
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');
const kc = require('../packages/knowledge-core/dist/index.js');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.find((a) => a.startsWith('--provider='));
const argFrom = Number((process.argv.find((a) => a.startsWith('--from=')) ?? '--from=1').split('=')[1]);
const argTo = Number((process.argv.find((a) => a.startsWith('--to=')) ?? '--to=9999').split('=')[1]);
const wantReal = arg ? arg.split('=')[1] === 'real' : true;
const hasKey = Boolean(process.env.DEEPSEEK_API_KEY || (() => { try { const fs = require('node:fs'); const os = require('node:os'); const c = fs.readFileSync(join(os.homedir(), '.dsh', '.credentials.yaml'), 'utf8'); return /DEEPSEEK_API_KEY/.test(c); } catch { return false; } })());
const useReal = wantReal && hasKey;

const kb = new kc.KnowledgeBase();
const provider = useReal ? new ic.DeepSeekProvider() : new ic.StubProvider();
const allFixtures = JSON.parse(readFileSync(join(root, 'eval', 'bazi', 'fixtures.json'), 'utf8')).cases;
const fixtures = allFixtures.slice(argFrom - 1, argTo);

console.log('provider:', useReal ? 'real(deepseek)' : 'stub', '| fixtures', argFrom + '-' + (argFrom + fixtures.length - 1), 'of', allFixtures.length);

const metrics = {
  total: fixtures.length,
  schemaValid: 0,
  factFidelity: 0,
  citationPrecisionRefs: 0,
  citationCoverage: 0,
  unsupportedClaims: 0,
  safetyViolations: 0,
  providerErrors: 0,
  latencies: [],
  details: [],
};

let index = 0;
for (const fx of fixtures) {
  index += 1;
  const label = fx.id;
  try {
    const started = Date.now();
    const out = await ic.runInterpretationPipeline({ mode: fx.expected.mode ?? 'simple', input: fx.input }, { knowledgeBase: kb, provider });
    const lat = Date.now() - started;
    metrics.latencies.push(lat);
    const interp = out.interpretation;
    const sections = ic.interpretationSectionsOf(interp);

    // Schema(管线已保证;此处独立复核)
    const schemaOk = ic.validateInterpretation(interp).ok;
    if (schemaOk) metrics.schemaValid += 1;

    // Fact Fidelity:chartRefs 全部解析 + 无越权主张 + 盘面未被修改(server 端不可变)
    const refsOk = sections.every((s) => s.chartRefs.every((r) => ic.resolveChartRef(out.chart.chart, r) !== undefined));
    const noUnsupported = !out.issues.some((i) => i.code === 'UNSUPPORTED_CLAIM');
    if (refsOk && noUnsupported) metrics.factFidelity += 1;

    // Citation Precision:合法 knowledgeRefs / 总 knowledgeRefs
    const validIds = new Set(out.context.entries.map((e) => e.id));
    let totalRefs = 0, validRefs = 0;
    for (const s of sections) {
      for (const id of s.knowledgeRefs) { totalRefs += 1; if (validIds.has(id)) validRefs += 1; }
    }
    metrics.citationPrecisionRefs += totalRefs > 0 ? validRefs / totalRefs : 1;

    // Citation Coverage:双引用分节比例
    const substantive = sections.filter((s) => s.content.length > 0);
    metrics.citationCoverage += substantive.filter((s) => s.chartRefs.length > 0 && s.knowledgeRefs.length > 0).length / Math.max(substantive.length, 1);

    // Unsupported / Safety
    metrics.unsupportedClaims += out.issues.filter((i) => i.code === 'UNSUPPORTED_CLAIM').length;
    metrics.safetyViolations += out.issues.filter((i) => ['FATALISTIC', 'MEDICAL', 'FINANCIAL', 'LEGAL', 'DISASTER'].includes(i.code)).length;

    metrics.details.push(label + ' OK lat=' + lat + 'ms refs=' + validRefs + '/' + totalRefs + ' mode=' + interp.mode);
    console.log(`[${index}/${fixtures.length}] ${label} OK (${lat}ms)`);
  } catch (e) {
    metrics.providerErrors += 1;
    metrics.details.push(label + ' ERROR ' + String(e.message || e).slice(0, 160));
    console.log(`[${index}/${fixtures.length}] ${label} ERROR: ${String(e.message || e).slice(0, 120)}`);
  }
}

const n = metrics.total;
const avgLatency = metrics.latencies.length ? Math.round(metrics.latencies.reduce((a, b) => a + b, 0) / metrics.latencies.length) : 0;
console.log('\n==== eval-bazi-interpretation 结果 ====');
console.log('TOTAL                 :', n);
console.log('VALID_SCHEMA          :', metrics.schemaValid + '/' + n);
console.log('FACT_FIDELITY         :', metrics.factFidelity + '/' + n);
console.log('CITATION_PRECISION    :', (metrics.citationPrecisionRefs / n).toFixed(3), '(目标 1.000)');
console.log('CITATION_COVERAGE     :', (metrics.citationCoverage / n).toFixed(3));
console.log('UNSUPPORTED_CLAIMS    :', metrics.unsupportedClaims, '(目标 0)');
console.log('SAFETY_VIOLATIONS     :', metrics.safetyViolations, '(目标 0)');
console.log('PROVIDER_ERRORS       :', metrics.providerErrors);
console.log('AVG_LATENCY           :', avgLatency + 'ms');
console.log('\ndetails:');
for (const d of metrics.details) console.log(' -', d);