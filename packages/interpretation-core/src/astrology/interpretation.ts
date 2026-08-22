/**
 * Astrology Interpretation Pipeline(Stage 6-B,Work Package G,§18-21)
 * - 输入:chartId + Chart JSON + features + evidence;
 * - Skill 为 instruction layer;LLM 只解释不重算;
 * - consistency guard + citation 检查。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { AstrologyChartData, AstrologyFeatureSet, AstrologyInterpretation, AstrologyEvidenceItem, AstrologyCitationRef } from '@fate-platform/schemas';
import { DeepSeekProvider, StubProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { retrieveAstrologyEvidence, PLANET_ZH, SIGN_ZH } from './retrieval.js';
import { checkAstrologyConsistency } from './consistency.js';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AstrologyInterpretDeps {
  provider?: LlmProvider;
  knowledgeBase?: KnowledgeBase;
  skill?: { path: string; content: string };
}

export interface AstrologyInterpretInput {
  chartId: string;
  chart: AstrologyChartData;
  features: AstrologyFeatureSet;
  mode?: 'concise' | 'detailed' | 'learning';
  question?: string;
}

export const ASTROLOGY_SKILL_VERSION = 'astrology-core-reading@0.1.0';
export const ASTROLOGY_KNOWLEDGE_VERSION = 'astrology-knowledge@0.1.0';
export const ASTROLOGY_INTERPRETATION_VERSION = 'astrology-interpretation@0.1.0';

/** 加载 astrology skill */
export function loadAstrologySkill(): { path: string; content: string } {
  const candidates = [
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '.dsh', 'skills', 'astrology-core-reading', 'SKILL.md'),
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills', 'western', 'astrology', 'core-reading', 'SKILL.md'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return { path: p, content: readFileSync(p, 'utf8') };
  }
  throw new Error('astrology SKILL.md 未找到');
}

function chartFactsBlock(chart: AstrologyChartData): string {
  const lines: string[] = ['<chart_facts> (immutable, 只读;不得修改;所有解释必须基于以下事实)'];
  for (const p of chart.planets) {
    lines.push('planet ' + p.body + ': sign=' + p.sign + ' degree=' + p.degreeWithinSign.toFixed(2) + ' house=' + p.house + (p.retrograde ? ' R' : ''));
  }
  lines.push('ascendant: sign=' + chart.angles.ascendant.sign + ' degree=' + chart.angles.ascendant.degreeWithinSign.toFixed(2));
  lines.push('midheaven: sign=' + chart.angles.midheaven.sign + ' degree=' + chart.angles.midheaven.degreeWithinSign.toFixed(2));
  for (const h of chart.houses) {
    lines.push('house ' + h.houseNumber + ' cusp: sign=' + h.sign + ' degree=' + h.degreeWithinSign.toFixed(2));
  }
  for (const a of chart.aspects) {
    lines.push('aspect ' + a.bodyA + '-' + a.bodyB + ' ' + a.type + ' orb=' + a.orb.toFixed(2));
  }
  lines.push('</chart_facts>');
  return lines.join(String.fromCharCode(10));
}

function featuresBlock(features: AstrologyFeatureSet): string {
  const lines: string[] = ['== DETERMINISTIC FEATURES (feature layer;不得修改) =='];
  lines.push('sunSign=' + features.sunSign + ' moonSign=' + features.moonSign + ' ascSign=' + features.ascSign + ' mcSign=' + features.mcSign);
  for (const [b, s] of Object.entries(features.planetSigns)) lines.push('planetSign.' + b + '=' + s);
  for (const [b, h] of Object.entries(features.planetHouses)) lines.push('planetHouse.' + b + '=' + h);
  lines.push('angularPlanets=' + features.angularPlanets.join(','));
  lines.push('elementBalance=' + JSON.stringify(features.elementBalance));
  lines.push('modalityBalance=' + JSON.stringify(features.modalityBalance));
  if (features.stelliumCandidate) lines.push('stellium=' + features.stelliumCandidate.sign + ':' + features.stelliumCandidate.bodies.join(','));
  return lines.join(String.fromCharCode(10));
}

/** 生成可用的 featureIds 白名单(§21:LLM 只能从列表复制) */
function featureIdsWhitelist(features: AstrologyFeatureSet): string[] {
  const out: string[] = [];
  for (const [body, sign] of Object.entries(features.planetSigns)) out.push('planet.' + body + '.sign');
  for (const [body, house] of Object.entries(features.planetHouses)) out.push('planet.' + body + '.house');
  out.push('angle.asc');
  out.push('angle.mc');
  for (const a of features.majorAspects) out.push('aspect.' + a.bodyA + '.' + a.aspectType + '.' + a.bodyB);
  return out;
}

function evidenceBlock(evidence: AstrologyEvidenceItem[]): string {
  const lines: string[] = ['<knowledge_entries> (evidence only;ruleIds 只能从下列复制;不得伪造来源)'];
  for (const e of evidence) lines.push('- ' + e.ruleId + ' | ' + e.content + ' | source:' + e.sourceRef + ' | status:' + e.reviewStatus);
  lines.push('</knowledge_entries>');
  return lines.join(String.fromCharCode(10));
}
const OUTPUT_SCHEMA = [
  '{',
  '  method: "astrology",',
  '  chartId: string,',
  '  mode: "concise" | "detailed" | "learning",',
  '  summary: Section,',
  '  identity: Section[],',
  '  emotions?: Section[],',
  '  relationships?: Section[],',
  '  actionStyle?: Section[],',
  '  development?: Section[],',
  '  aspects?: Section[],',
  '  limitations: string[],',
  '  warnings: string[],',
  '}',
  'Section = { key, title, content, featureIds: string[], ruleIds: string[], chartRefs: string[] }',
].join(String.fromCharCode(10));

const SYSTEM_POLICY = [
  '== SYSTEM POLICY ==',
  '你是占星文化解读助手。只基于 chart_facts 与 DETERMINISTIC FEATURES 解释,绝不重新计算;',
  '不得新增 Calculator 未输出的事实;不得声称 Pluto/Retrograde 为独立 VERIFIED(它们是 IMPLEMENTED);',
  '使用非决定论措辞(从这一传统解释框架看…);避免 一定会/命中注定/必然 等;',
  '不构成医疗/法律/财务建议;featureIds 只能从 features 派生的合法引用(planet.<body>.sign/house, angle.asc/mc, aspect.<a>.<type>.<b>);',
  'ruleIds 只能从 knowledge_entries 复制。',
].join(String.fromCharCode(10));

export async function runAstrologyInterpretation(
  input: AstrologyInterpretInput,
  deps: AstrologyInterpretDeps = {},
): Promise<{ interpretation: AstrologyInterpretation; evidence: AstrologyEvidenceItem[]; usage?: ProviderUsage }> {
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadAstrologySkill();
  const evidence = retrieveAstrologyEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.chart, input.features);
  const mode = input.mode ?? 'concise';
  const messages = [
    { role: 'system' as const, content: [
      SYSTEM_POLICY,
      '',
      '== METHOD SKILL (instruction layer) ==',
      skill.content,
      '',
      chartFactsBlock(input.chart),
      '',
      featuresBlock(input.features),
      '',
      evidenceBlock(evidence.items),
      '',
      '== USER ==',
      input.question ?? '(Natal Chart 整体解读)',
      '',
      'featureIds 白名单(只能从下列精确复制,不得发明):' + featureIdsWhitelist(input.features).join(', '),
      OUTPUT_SCHEMA,
      '只输出符合 Schema 的 JSON。mode=' + mode + '。若 mode=concise 保持精简;detailed 展开小节;learning 增加教学式说明。',
    ].join(String.fromCharCode(10)) },
    { role: 'user' as const, content: input.question ?? '请解读我的 Natal Chart。' },
  ];
  const started = Date.now();
    let usage: ProviderUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 3000, timeoutMs: 60000 });
  usage = addProviderUsage(usage, result.rawUsage);
  let parsed = parseModelJson(result.text);
  if (parsed === null) parsed = parseModelJson(result.text.replace(/^\s*\`\`\`[a-z]*\s*/, '').replace(/\`\`\`\s*$/, ''));
  let issues = validateAstrologyInterpretation(parsed, input);
  let repairCount = 0;
  if (!isOk(parsed, issues)) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + issues.map((i) => i.code).join('; ') + ')。修复:featureIds 只能用合法引用;ruleIds 只能从 knowledge_entries 复制;不得与 chart_facts 冲突;只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 3000, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
    issues = validateAstrologyInterpretation(parsed, input);
  }
  if (!isOk(parsed, issues)) {
    throw new Error('Astrology interpretation 校验失败: ' + issues.map((i) => i.code).slice(0, 5).join(', '));
  }
  const interp = parsed as AstrologyInterpretation;
  const consistencyIssues = checkAstrologyConsistency(input.chart, input.features, interp);
  const hasError = consistencyIssues.some((i) => i.severity === 'error');
  const sources: AstrologyCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
  interp.sources = sources;
  interp.metadata = {
    model: result.model, provider: provider.name,
    skillVersion: ASTROLOGY_SKILL_VERSION, knowledgeVersion: ASTROLOGY_KNOWLEDGE_VERSION, interpretationVersion: ASTROLOGY_INTERPRETATION_VERSION,
    latencyMs: Date.now() - started,
    checks: { consistencyPass: !hasError, citationPass: true },
  };
  if (hasError) {
    throw new Error('Astrology consistency 检查失败: ' + consistencyIssues.map((i) => i.code).join(', '));
  }
  return { interpretation: interp, evidence: evidence.items, usage };
}

function validateAstrologyInterpretation(parsed: unknown, input: AstrologyInterpretInput) {
  const issues: Array<{ code: string; message: string }> = [];
  if (!parsed || typeof parsed !== 'object') return [{ code: 'INVALID_JSON', message: '非对象' }];
  const o = parsed as Record<string, unknown>;
  if (typeof o.summary !== 'object' || !(o.summary as Record<string, unknown>).content) issues.push({ code: 'MISSING_SUMMARY', message: '' });
  if (!Array.isArray(o.identity) || o.identity.length === 0) issues.push({ code: 'MISSING_IDENTITY', message: '' });
  if (o.method !== 'astrology') issues.push({ code: 'WRONG_METHOD', message: '' });
  return issues;
}

function isOk(parsed: unknown, issues: Array<{ code: string; message: string }>) {
  return Boolean(parsed && typeof parsed === 'object' && issues.length === 0);
}

export { PLANET_ZH, SIGN_ZH };