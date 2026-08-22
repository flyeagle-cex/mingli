/**
 * Bazi Interpretation Pipeline(Stage 6-D,§15)
 * - 输入:chartId + Chart + features + evidence;
 * - Skill 为 instruction layer;LLM 只解释不重排;
 * - consistency guard + citation trace;
 * - 复用共享 Model Provider(DeepSeek/Stub)与 validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { BaziChartData, BaziFeatureSet, BaziInterpretation, BaziEvidenceItem, BaziCitationRef, BaziInterpretationSection } from '@fate-platform/schemas';
import { DeepSeekProvider, StubProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { retrieveBaziEvidence } from './retrieval.js';
import { checkBaziConsistency } from './consistency.js';
import { buildBaziFactContract, factContractBlock } from '../fact-contract.js';
import { resolveTopic, normalizeInterpretMode, topicPromptBlock, DEPTH_GUIDE } from '../topic-prompt.js';
import { baziTopicContract } from './topics.js';
import type { TopicId } from '../topic-router.js';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface BaziInterpretDeps {
  provider?: LlmProvider;
  knowledgeBase?: KnowledgeBase;
  skill?: { path: string; content: string };
}

export interface BaziInterpretInput {
  chartId: string;
  chart: BaziChartData;
  features: BaziFeatureSet;
  mode?: 'concise' | 'standard' | 'deep' | 'detailed' | 'learning';
  /** Stage 6-K,§6:主题(缺省按 question 路由) */
  topic?: TopicId | string;
  question?: string;
}

export const BAZI_SKILL_VERSION = 'bazi-core-reading@0.1.0';
export const BAZI_KNOWLEDGE_VERSION = 'bazi-knowledge@0.1.0';
export const BAZI_INTERPRETATION_VERSION = 'bazi-interpretation@0.1.0';

/** 加载 bazi skill(§WP-F;skills/eastern/bazi/core-reading) */
export function loadBaziSkill(): { path: string; content: string } {
  const candidates = [
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills', 'eastern', 'bazi', 'core-reading', 'SKILL.md'),
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills', 'bazi', 'core-reading', 'SKILL.md'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return { path: p, content: readFileSync(p, 'utf8') };
  }
  throw new Error('bazi SKILL.md 未找到');
}

function chartFactsBlock(chart: BaziChartData): string {
  const lines: string[] = ['<chart_facts> (immutable, 只读;不得修改;所有解释必须基于以下事实)'];
  lines.push('year_pillar: ' + chart.fourPillars.year.stem + chart.fourPillars.year.branch);
  lines.push('month_pillar: ' + chart.fourPillars.month.stem + chart.fourPillars.month.branch);
  lines.push('day_pillar: ' + chart.fourPillars.day.stem + chart.fourPillars.day.branch);
  lines.push('hour_pillar: ' + chart.fourPillars.hour.stem + chart.fourPillars.hour.branch);
  const d = chart.fiveElements?.distribution;
  if (d) lines.push('five_elements: wood=' + d.wood + ' fire=' + d.fire + ' earth=' + d.earth + ' metal=' + d.metal + ' water=' + d.water);
  if (chart.tenGods) lines.push('ten_gods(year,month,day,hour): ' + chart.tenGods.join(','));
  if (chart.dayun) lines.push('dayun: direction=' + chart.dayun.direction + ' startAge=' + chart.dayun.startAge + ' cycles=' + chart.dayun.cycles.length);
  lines.push('</chart_facts>');
  return lines.join(String.fromCharCode(10));
}

function featuresBlock(features: BaziFeatureSet): string {
  const lines: string[] = ['== DETERMINISTIC FEATURES (feature layer;不得修改) =='];
  lines.push('day_master: ' + features.dayMaster.stem + '(' + features.dayMaster.element + ',' + features.dayMaster.yinYang + ')');
  lines.push('month_branch: ' + features.monthBranch + '(' + features.monthBranchElement + ',' + features.season + ')');
  lines.push('element_balance: ' + JSON.stringify(features.fiveElementCounts));
  lines.push('yin_yang: yang=' + features.yinYangBalance.yang + ' yin=' + features.yinYangBalance.yin);
  lines.push('ten_gods: year=' + features.tenGods.year + ' month=' + features.tenGods.month + ' day=' + features.tenGods.day + ' hour=' + features.tenGods.hour);
  if (features.dayun) lines.push('dayun: ' + features.dayun.direction + ' startAge=' + features.dayun.startAge + ' cycles=' + features.dayun.cycleCount);
  return lines.join(String.fromCharCode(10));
}

/** 生成可用的 featureIds 白名单(§10:LLM 只能从列表复制) */
function featureIdsWhitelist(features: BaziFeatureSet): string[] {
  return features.featureIds;
}

function evidenceBlock(evidence: BaziEvidenceItem[]): string {
  const lines: string[] = ['<knowledge_entries> (evidence only;ruleIds 只能从下列复制;method 只能 bazi.*)'];
  for (const e of evidence) lines.push('- ' + e.ruleId + ' | ' + e.content + ' | source:' + e.sourceRef + ' | status:' + e.reviewStatus);
  lines.push('</knowledge_entries>');
  return lines.join(String.fromCharCode(10));
}

const OUTPUT_SCHEMA = [
  '{',
  '  method: "bazi",',
  '  chartId: string,',
  '  mode: "concise" | "standard" | "deep",',
  '  summary: Section,',
  '  pillars: Section[](四柱,1-4 节),',
  '  dayMasterSection: Section,',
  '  elementsSection: Section,',
  '  tenGodsSection?: Section,',
  '  structureSection?: Section,',
  '  limitations: string[],',
  '  warnings: string[],',
  '}',
  'Section = { key, title, content, featureIds: string[], ruleIds: string[], chartRefs: string[] }',
].join(String.fromCharCode(10));

const SYSTEM_POLICY = [
  '== SYSTEM POLICY ==',
  '你是八字文化解读助手。只基于 chart_facts 与 DETERMINISTIC FEATURES 解释,绝不重新排盘;',
  '不得新增 Calculator 未输出的事实;不得修改四柱 / 日主;不得自算十神;不得猜出生时间;',
  '不得引入 astrology 或其他方法证据;ruleIds 只能从 knowledge_entries 复制(仅 bazi.*);',
  '使用非决定论措辞(从这一传统解释框架看…);避免 一定会/命中注定/必然 等;',
  '不构成医疗/法律/财务建议;featureIds 只能从 features 白名单精确复制。',
].join(String.fromCharCode(10));

/** Stage 6-K:模型偶发把 Section 输出为字符串 → 包装为 Section 对象(不改内容) */
function coerceSections(parsed: unknown): unknown {
  if (!parsed || typeof parsed !== 'object') return parsed;
  const o = parsed as Record<string, unknown>;
  for (const key of ['summary', 'transmissionsSection', 'generalsSection', 'dayMasterSection', 'elementsSection', 'tenGodsSection', 'structureSection', 'hexagramSection', 'changeSection', 'bodyUseSection']) {
    const v = o[key];
    if (typeof v === 'string' && v.trim().length > 0) {
      o[key] = { key: key, title: key, content: v, featureIds: [], ruleIds: [], chartRefs: [] };
    }
  }
  return parsed;
}

export async function runBaziInterpretation(
  input: BaziInterpretInput,
  deps: BaziInterpretDeps = {},
): Promise<{ interpretation: BaziInterpretation; evidence: BaziEvidenceItem[]; usage?: ProviderUsage }> {
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadBaziSkill();
  const topic = resolveTopic(input.topic, input.question);
  const mode = normalizeInterpretMode(input.mode);
  const contract = baziTopicContract(topic);
  const evidence = retrieveBaziEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.chart, input.features, { topicId: topic });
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
      topicPromptBlock(contract, topic),
      '',
      factContractBlock(buildBaziFactContract(input.features)),
      '',
      DEPTH_GUIDE[mode],
      '',
      '== USER ==',
      input.question ?? '(四柱整体解读)',
      '',
      'featureIds 白名单(只能从下列精确复制,不得发明):' + featureIdsWhitelist(input.features).join(', '),
      OUTPUT_SCHEMA,
      '只输出符合 Schema 的 JSON。mode=' + mode + ',topic=' + topic + '。',
    ].join(String.fromCharCode(10)) },
    { role: 'user' as const, content: input.question ?? '请解读我的八字。' },
  ];
  const started = Date.now();
  // Stage 6-K:按深度给 token 预算(deep 1800-3000 字需要更大输出空间)
  const maxTokens = mode === 'deep' ? 8000 : mode === 'standard' ? 5000 : 1600;
    let usage: ProviderUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
const result = await provider.complete(messages, { temperature: 0.4, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, result.rawUsage);
  let parsed = coerceSections(parseModelJson(result.text));
  if (parsed === null) parsed = parseModelJson(result.text.replace(/^s*```[a-z]*s*/, '').replace(/```s*$/, ''));
  let issues = validateBaziInterpretation(parsed, input);
  let repairCount = 0;
  let regenCount = 0;
  if (!isOk(parsed, issues)) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + issues.map((i) => i.code).join('; ') + ')。修复:featureIds 只能用白名单;ruleIds 只能从 knowledge_entries 复制(仅 bazi.*);不得与 chart_facts 冲突;不得修改四柱/日主;十神只能照抄 deterministic ten_gods;不得输出格局/喜用神/身强身弱;topicSections 按 TOPIC sections 输出;只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = coerceSections(parseModelJson(repairResult.text));
    issues = validateBaziInterpretation(parsed, input);
  }
  if (!isOk(parsed, issues)) {
    throw new Error('Bazi interpretation 校验失败: ' + issues.map((i) => i.code).slice(0, 5).join(', '));
  }
  const interp = parsed as BaziInterpretation;
  // chartId 是盘面事实,由 pipeline 确定性写入(不信任 LLM 输出)
  interp.chartId = input.chartId;
  const consistencyIssues = checkBaziConsistency(input.chart, input.features, interp);
  const hasError = consistencyIssues.some((i) => i.severity === 'error');
  const sources: BaziCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
  interp.sources = sources;
  interp.metadata = {
    model: result.model, provider: provider.name,
    skillVersion: BAZI_SKILL_VERSION, knowledgeVersion: BAZI_KNOWLEDGE_VERSION, interpretationVersion: BAZI_INTERPRETATION_VERSION,
    latencyMs: Date.now() - started,
    checks: { consistencyPass: !hasError, citationPass: true },
  };
  if (hasError) {
    // Stage 6-K,§60:有界再生成(1 次;把具体冲突告诉模型,不允许静默放宽守卫)
    if (regenCount === 0) {
      regenCount = 1;
      const regenMsg = '上次输出通过 JSON 校验但守卫拒绝(' + consistencyIssues.map((i) => i.code + ':' + i.message).slice(0, 4).join('; ') + ')。请按上述具体冲突修正后重新输出完整 JSON:不得修改四柱/日主;十神只能照抄 deterministic ten_gods;不得输出格局/喜用神/身强身弱;只输出 JSON。';
      const regenResult = await provider.complete([...messages, { role: 'user', content: regenMsg }], { temperature: 0.2, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, regenResult.rawUsage);
      const regenParsed = coerceSections(parseModelJson(regenResult.text));
      const regenIssues = validateBaziInterpretation(regenParsed, input);
      if (isOk(regenParsed, regenIssues)) {
        const regenInterp = regenParsed as BaziInterpretation;
        regenInterp.chartId = input.chartId;
        const regenConsistency = checkBaziConsistency(input.chart, input.features, regenInterp);
        const regenHasError = regenConsistency.some((i) => i.severity === 'error');
        if (!regenHasError) {
          const regenSources: BaziCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
          regenInterp.sources = regenSources;
          regenInterp.metadata = {
            model: regenResult.model, provider: provider.name,
            skillVersion: BAZI_SKILL_VERSION,
            knowledgeVersion: BAZI_KNOWLEDGE_VERSION,
            interpretationVersion: BAZI_INTERPRETATION_VERSION,
            latencyMs: Date.now() - started,
            checks: { consistencyPass: true, citationPass: true },
          };
          return { interpretation: regenInterp, evidence: evidence.items, usage };
        }
      }
    }
    throw new Error('Bazi consistency 检查失败: ' + consistencyIssues.map((i) => i.code).join(', '));
  }
  return { interpretation: interp, evidence: evidence.items, usage };
}

function validateBaziInterpretation(parsed: unknown, input: BaziInterpretInput) {
  const issues: Array<{ code: string; message: string }> = [];
  if (!parsed || typeof parsed !== 'object') return [{ code: 'INVALID_JSON', message: '非对象' }];
  const o = parsed as Record<string, unknown>;
  if (typeof o.summary !== 'object' || !(o.summary as Record<string, unknown>).content) issues.push({ code: 'MISSING_SUMMARY', message: '' });
  if (!Array.isArray(o.pillars) || o.pillars.length === 0) issues.push({ code: 'MISSING_PILLARS', message: '' });
  if (typeof o.dayMasterSection !== 'object' || !(o.dayMasterSection as Record<string, unknown>).content) issues.push({ code: 'MISSING_DAY_MASTER', message: '' });
  if (typeof o.elementsSection !== 'object' || !(o.elementsSection as Record<string, unknown>).content) issues.push({ code: 'MISSING_ELEMENTS', message: '' });
  if (o.method !== 'bazi') issues.push({ code: 'WRONG_METHOD', message: '' });
  return issues;
}

function isOk(parsed: unknown, issues: Array<{ code: string; message: string }>) {
  return Boolean(parsed && typeof parsed === 'object' && issues.length === 0);
}