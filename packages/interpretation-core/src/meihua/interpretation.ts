/**
 * Meihua Interpretation Pipeline(Stage 6-G,§33)
 * - 输入:chartId + immutable Divination State + features + evidence;
 * - Skill 为 instruction layer;LLM 只解释已生成的卦象,绝不起卦;
 * - consistency guard + citation trace;复用共享 Provider/validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { MeihuaDivinationState, MeihuaFeatureSet, MeihuaInterpretation, MeihuaEvidenceItem, MeihuaCitationRef, MeihuaInterpretationSection } from '@fate-platform/schemas';
import { DeepSeekProvider, StubProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { retrieveMeihuaEvidence } from './retrieval.js';
import { checkMeihuaConsistency } from './consistency.js';
import { DECISION_BOUNDARY_POLICY } from '../decision-boundary.js';
import { buildMeihuaFactContract, factContractBlock } from '../fact-contract.js';
import { resolveTopic, normalizeInterpretMode, topicPromptBlock, DEPTH_GUIDE } from '../topic-prompt.js';
import { meihuaTopicContract } from './topics.js';
import type { TopicId } from '../topic-router.js';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface MeihuaInterpretDeps {
  provider?: LlmProvider;
  knowledgeBase?: KnowledgeBase;
  skill?: { path: string; content: string };
}

export interface MeihuaInterpretInput {
  chartId: string;
  state: MeihuaDivinationState;
  features: MeihuaFeatureSet;
  mode?: 'concise' | 'standard' | 'deep' | 'detailed' | 'learning';
  /** Stage 6-K,§6:主题(缺省按 question 路由) */
  topic?: TopicId | string;
  question?: string;
}

export const MEIHUA_SKILL_VERSION = 'meihua-core-reading@0.1.0';
export const MEIHUA_KNOWLEDGE_VERSION = 'meihua-knowledge@0.1.0';
export const MEIHUA_INTERPRETATION_VERSION = 'meihua-interpretation@0.1.0';

export function loadMeihuaSkill(): { path: string; content: string } {
  const candidates = [
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills', 'eastern', 'meihua', 'core-reading', 'SKILL.md'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return { path: p, content: readFileSync(p, 'utf8') };
  }
  throw new Error('meihua SKILL.md 未找到');
}

function stateFactsBlock(state: MeihuaDivinationState): string {
  const lines: string[] = ['<divination_facts> (immutable, 只读;不得修改;这是已经生成的卦象,你绝不能重新起卦)'];
  lines.push('divinationId: ' + state.divinationId);
  lines.push('mode: ' + state.modeId);
  lines.push('upper_trigram: ' + state.upperTrigram.canonicalName + '(' + state.upperTrigram.element + ')');
  lines.push('lower_trigram: ' + state.lowerTrigram.canonicalName + '(' + state.lowerTrigram.element + ')');
  lines.push('original_hexagram: ' + state.originalHexagram.canonicalName + '(#' + state.originalHexagram.number + ')');
  lines.push('moving_line: ' + state.movingLine);
  lines.push('changed_hexagram: ' + state.changedHexagram.canonicalName + '(#' + state.changedHexagram.number + ')');
  lines.push('mutual_hexagram: ' + state.mutualHexagram.canonicalName + '(#' + state.mutualHexagram.number + ')');
  lines.push('body_trigram: ' + state.bodyTrigram.canonicalName + '(' + state.bodyTrigram.element + ')');
  lines.push('use_trigram: ' + state.useTrigram.canonicalName + '(' + state.useTrigram.element + ')');
  lines.push('</divination_facts>');
  return lines.join(String.fromCharCode(10));
}

function featuresBlock(features: MeihuaFeatureSet): string {
  const lines: string[] = ['== DETERMINISTIC FEATURES (feature layer;不得修改) =='];
  lines.push('mode: ' + features.modeId);
  lines.push('moving_line: ' + features.movingLine);
  lines.push('body/use: ' + features.bodyTrigramId + '/' + features.useTrigramId + ' (' + features.bodyElement + '/' + features.useElement + ')');
  lines.push('element_relation: ' + features.elementRelation);
  return lines.join(String.fromCharCode(10));
}

function evidenceBlock(evidence: MeihuaEvidenceItem[]): string {
  const lines: string[] = ['<knowledge_entries> (evidence only;ruleIds 只能从下列复制;method 只能 meihua.*)'];
  for (const e of evidence) lines.push('- ' + e.ruleId + ' | ' + e.content + ' | source:' + e.sourceRef + ' | status:' + e.reviewStatus);
  lines.push('</knowledge_entries>');
  return lines.join(String.fromCharCode(10));
}

const OUTPUT_SCHEMA = [
  '{',
  '  method: "meihua",',
  '  divinationId: string,',
  '  mode: "concise" | "standard" | "deep",',
  '  summary: Section,',
  '  hexagramSection: Section,',
  '  changeSection: Section,',
  '  bodyUseSection?: Section,',
  '  limitations: string[],',
  '  warnings: string[],',
  '}',
  'Section = { key, title, content, featureIds: string[], ruleIds: string[], chartRefs: string[] }',
].join(String.fromCharCode(10));

const SYSTEM_POLICY = [
  '== SYSTEM POLICY ==',
  '你是梅花易数文化解读助手。只基于 divination_facts 解释已经生成的卦象;你绝不起卦、重新起卦、修改上下卦/本卦/动爻/变卦/互卦/体用/divinationId;',
  '不得新增盘面未生成的卦象;不得引入 astrology/bazi/liuren/tarot 或其他方法证据;ruleIds 只能从 knowledge_entries 复制(仅 meihua.*);',
  '使用非决定论措辞(从梅花易数这一传统解释框架看…;可以把它理解为…);避免 一定会/这卦证明你必定/一定有灾 等;',
  '不构成医疗/法律/财务建议;featureIds 只能从 features 白名单精确复制。',
  'Stage 6-J 分节职责(summary 不得重复 detailed):summary 最多 2-4 句,只做整体点题(如本卦与变卦的总体动向),不得展开卦象细节;hexagramSection 只讲本卦与上下卦;changeSection 只讲动爻/变卦/互卦;bodyUseSection 只讲体用生克;各节内容不得互相重复或复述 summary 已写内容;禁止模板级重复。',
  DECISION_BOUNDARY_POLICY,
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

export async function runMeihuaInterpretation(
  input: MeihuaInterpretInput,
  deps: MeihuaInterpretDeps = {},
): Promise<{ interpretation: MeihuaInterpretation; evidence: MeihuaEvidenceItem[]; usage?: ProviderUsage }> {
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadMeihuaSkill();
  const topic = resolveTopic(input.topic, input.question);
  const mode = normalizeInterpretMode(input.mode);
  const contract = meihuaTopicContract(topic);
  const evidence = retrieveMeihuaEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.state, input.features, { topicId: topic });
  const messages = [
    { role: 'system' as const, content: [
      SYSTEM_POLICY,
      '',
      '== METHOD SKILL (instruction layer) ==',
      skill.content,
      '',
      stateFactsBlock(input.state),
      '',
      featuresBlock(input.features),
      '',
      evidenceBlock(evidence.items),
      '',
      topicPromptBlock(contract, topic),
      '',
      factContractBlock(buildMeihuaFactContract()),
      '',
      DEPTH_GUIDE[mode],
      '',
      '== USER ==',
      input.question ?? '(整体解读)',
      '',
      'featureIds 白名单(只能从下列精确复制,不得发明):' + input.features.featureIds.join(', '),
      OUTPUT_SCHEMA,
      '只输出符合 Schema 的 JSON。mode=' + mode + ',topic=' + topic + '。',
    ].join(String.fromCharCode(10)) },
    { role: 'user' as const, content: input.question ?? '请解读这个卦象。' },
  ];
  const started = Date.now();
  // Stage 6-K:按深度给 token 预算(deep 1800-3000 字需要更大输出空间)
  const maxTokens = mode === 'deep' ? 8000 : mode === 'standard' ? 5000 : 1600;
    let usage: ProviderUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
const result = await provider.complete(messages, { temperature: 0.4, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, result.rawUsage);
  let parsed = coerceSections(parseModelJson(result.text));
  if (parsed === null) parsed = parseModelJson(result.text.replace(/^\s*\`\`\`[a-z]*\s*/, '').replace(/\`\`\`\s*$/, ''));
  let issues = validateMeihuaInterpretation(parsed, input);
  let repairCount = 0;
  let regenCount = 0;
  if (!isOk(parsed, issues)) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + issues.map((i) => i.code).join('; ') + ')。修复:divinationId 必须为盘面 divinationId;featureIds 只能用白名单;ruleIds 只能从 knowledge_entries 复制(仅 meihua.*);不得起卦/改卦;summary 不超过 4 句且不得重复各节内容;topicSections 按 TOPIC sections 输出;只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = coerceSections(parseModelJson(repairResult.text));
    issues = validateMeihuaInterpretation(parsed, input);
  }
  if (!isOk(parsed, issues)) {
    throw new Error('Meihua interpretation 校验失败: ' + issues.map((i) => i.code).slice(0, 5).join(', '));
  }
  const interp = parsed as MeihuaInterpretation;
  // divinationId/chartId 是盘面事实,由 pipeline 确定性写入(§36)
  interp.divinationId = input.state.divinationId;
  interp.chartId = input.chartId;
  const consistencyIssues = checkMeihuaConsistency(input.state, input.features, interp);
  const hasError = consistencyIssues.some((i) => i.severity === 'error');
  const sources: MeihuaCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
  interp.sources = sources;
  interp.metadata = {
    model: result.model, provider: provider.name,
    skillVersion: MEIHUA_SKILL_VERSION, knowledgeVersion: MEIHUA_KNOWLEDGE_VERSION, interpretationVersion: MEIHUA_INTERPRETATION_VERSION,
    latencyMs: Date.now() - started,
    checks: { consistencyPass: !hasError, citationPass: true },
  };
  if (hasError) {
    // Stage 6-K,§60:有界再生成(1 次;把具体冲突告诉模型,不允许静默放宽守卫)
    if (regenCount === 0) {
      regenCount = 1;
      const regenMsg = '上次输出通过 JSON 校验但守卫拒绝(' + consistencyIssues.map((i) => i.code + ':' + i.message).slice(0, 4).join('; ') + ')。请按上述具体冲突修正后重新输出完整 JSON:不得起卦/改卦;不得改变本卦/动爻/变卦/互卦/体用;只输出 JSON。';
      const regenResult = await provider.complete([...messages, { role: 'user', content: regenMsg }], { temperature: 0.2, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, regenResult.rawUsage);
      const regenParsed = coerceSections(parseModelJson(regenResult.text));
      const regenIssues = validateMeihuaInterpretation(regenParsed, input);
      if (isOk(regenParsed, regenIssues)) {
        const regenInterp = regenParsed as MeihuaInterpretation;
        regenInterp.chartId = input.chartId;
        regenInterp.divinationId = input.state.divinationId;
        const regenConsistency = checkMeihuaConsistency(input.state, input.features, regenInterp);
        const regenHasError = regenConsistency.some((i) => i.severity === 'error');
        if (!regenHasError) {
          const regenSources: MeihuaCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
          regenInterp.sources = regenSources;
          regenInterp.metadata = {
            model: regenResult.model, provider: provider.name,
            skillVersion: MEIHUA_SKILL_VERSION,
            knowledgeVersion: MEIHUA_KNOWLEDGE_VERSION,
            interpretationVersion: MEIHUA_INTERPRETATION_VERSION,
            latencyMs: Date.now() - started,
            checks: { consistencyPass: true, citationPass: true },
          };
          return { interpretation: regenInterp, evidence: evidence.items, usage };
        }
      }
    }
    throw new Error('Meihua consistency 检查失败: ' + consistencyIssues.map((i) => i.code).join(', '));
  }
  return { interpretation: interp, evidence: evidence.items, usage };
}

function validateMeihuaInterpretation(parsed: unknown, input: MeihuaInterpretInput) {
  const issues: Array<{ code: string; message: string }> = [];
  if (!parsed || typeof parsed !== 'object') return [{ code: 'INVALID_JSON', message: '非对象' }];
  const o = parsed as Record<string, unknown>;
  if (typeof o.summary !== 'object' || !(o.summary as Record<string, unknown>).content) issues.push({ code: 'MISSING_SUMMARY', message: '' });
  if (typeof o.hexagramSection !== 'object' || !(o.hexagramSection as Record<string, unknown>).content) issues.push({ code: 'MISSING_HEXAGRAM', message: '' });
  if (typeof o.changeSection !== 'object' || !(o.changeSection as Record<string, unknown>).content) issues.push({ code: 'MISSING_CHANGE', message: '' });
  if (o.method !== 'meihua') issues.push({ code: 'WRONG_METHOD', message: '' });
  return issues;
}

function isOk(parsed: unknown, issues: Array<{ code: string; message: string }>) {
  return Boolean(parsed && typeof parsed === 'object' && issues.length === 0);
}