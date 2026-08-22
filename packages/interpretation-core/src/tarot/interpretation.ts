/**
 * Tarot Interpretation Pipeline(Stage 6-F,§24)
 * - 输入:chartId + immutable Draw + features + evidence;
 * - Skill 为 instruction layer;LLM 只解释已抽出的牌,绝不抽牌;
 * - consistency guard + citation trace;复用共享 Provider/validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { TarotDrawState, TarotFeatureSet, TarotInterpretation, TarotEvidenceItem, TarotCitationRef, TarotInterpretationSection } from '@fate-platform/schemas';
import { getTarotCard } from '@fate-platform/method-core';
import { DeepSeekProvider, StubProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { retrieveTarotEvidence } from './retrieval.js';
import { checkTarotConsistency } from './consistency.js';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface TarotInterpretDeps {
  provider?: LlmProvider;
  knowledgeBase?: KnowledgeBase;
  skill?: { path: string; content: string };
}

export interface TarotInterpretInput {
  chartId: string;
  draw: TarotDrawState;
  features: TarotFeatureSet;
  mode?: 'concise' | 'detailed' | 'learning';
  question?: string;
}

export const TAROT_SKILL_VERSION = 'tarot-core-reading@0.1.0';
export const TAROT_KNOWLEDGE_VERSION = 'tarot-knowledge@0.1.0';
export const TAROT_INTERPRETATION_VERSION = 'tarot-interpretation@0.1.0';

/** 加载 tarot skill(§WP-H;skills/western/tarot/core-reading) */
export function loadTarotSkill(): { path: string; content: string } {
  const candidates = [
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills', 'western', 'tarot', 'core-reading', 'SKILL.md'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return { path: p, content: readFileSync(p, 'utf8') };
  }
  throw new Error('tarot SKILL.md 未找到');
}

function drawFactsBlock(draw: TarotDrawState): string {
  const lines: string[] = ['<draw_facts> (immutable, 只读;不得修改;这是已经抽出的牌,你绝不能重新抽牌)'];
  lines.push('drawId: ' + draw.drawId);
  lines.push('spread: ' + draw.spreadId + ' (v' + draw.spreadVersion + ')');
  for (const c of draw.cards) {
    const card = getTarotCard(c.cardId);
    lines.push('position ' + c.positionId + ': ' + (card ? card.canonicalName : c.cardId) + ' (' + c.orientation + ')');
  }
  lines.push('</draw_facts>');
  return lines.join(String.fromCharCode(10));
}

function featuresBlock(features: TarotFeatureSet): string {
  const lines: string[] = ['== DETERMINISTIC FEATURES (feature layer;不得修改) =='];
  lines.push('spread: ' + features.spread.spreadId + ' cards=' + features.spread.cardCount);
  lines.push('major_count=' + features.majorArcanaCount + ' minor_count=' + features.minorArcanaCount);
  lines.push('orientation: upright=' + features.orientationCounts.upright + ' reversed=' + features.orientationCounts.reversed);
  lines.push('suit_distribution: ' + JSON.stringify(features.suitDistribution));
  return lines.join(String.fromCharCode(10));
}

function evidenceBlock(evidence: TarotEvidenceItem[]): string {
  const lines: string[] = ['<knowledge_entries> (evidence only;ruleIds 只能从下列复制;method 只能 tarot.*)'];
  for (const e of evidence) lines.push('- ' + e.ruleId + ' | ' + e.content + ' | source:' + e.sourceRef + ' | status:' + e.reviewStatus);
  lines.push('</knowledge_entries>');
  return lines.join(String.fromCharCode(10));
}

const OUTPUT_SCHEMA = [
  '{',
  '  method: "tarot",',
  '  drawId: string,',
  '  mode: "concise" | "detailed" | "learning",',
  '  summary: Section,',
  '  positions: Section[](每个 position 一节),',
  '  themeSection?: Section,',
  '  limitations: string[],',
  '  warnings: string[],',
  '}',
  'Section = { key, title, content, featureIds: string[], ruleIds: string[], chartRefs: string[] }',
].join(String.fromCharCode(10));

const SYSTEM_POLICY = [
  '== SYSTEM POLICY ==',
  '你是塔罗文化解读助手。只基于 draw_facts 解释已经抽出的牌;你绝不能抽牌、重新抽牌、更换牌面/正逆位/位置/drawId;',
  '不得新增盘面未抽到的牌;不得引入 astrology/bazi/liuren 或其他方法证据;ruleIds 只能从 knowledge_entries 复制(仅 tarot.*);',
  '使用非决定论措辞(从这组牌的象征结构看…;可以把它理解为…);避免 一定会/他必然会/这证明你会得病 等;',
  '不构成医疗/法律/财务/心理专业建议;featureIds 只能从 features 白名单精确复制。',
].join(String.fromCharCode(10));

export async function runTarotInterpretation(
  input: TarotInterpretInput,
  deps: TarotInterpretDeps = {},
): Promise<{ interpretation: TarotInterpretation; evidence: TarotEvidenceItem[]; usage?: ProviderUsage }> {
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadTarotSkill();
  const evidence = retrieveTarotEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.draw, input.features);
  const mode = input.mode ?? 'concise';
  const messages = [
    { role: 'system' as const, content: [
      SYSTEM_POLICY,
      '',
      '== METHOD SKILL (instruction layer) ==',
      skill.content,
      '',
      drawFactsBlock(input.draw),
      '',
      featuresBlock(input.features),
      '',
      evidenceBlock(evidence.items),
      '',
      '== USER ==',
      input.question ?? '(整体解读)',
      '',
      'featureIds 白名单(只能从下列精确复制,不得发明):' + input.features.featureIds.join(', '),
      OUTPUT_SCHEMA,
      '只输出符合 Schema 的 JSON。mode=' + mode + '。若 mode=concise 保持精简;detailed 展开小节;learning 增加教学式说明。',
    ].join(String.fromCharCode(10)) },
    { role: 'user' as const, content: input.question ?? '请解读我抽到的牌。' },
  ];
  const started = Date.now();
    let usage: ProviderUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 3000, timeoutMs: 60000 });
  usage = addProviderUsage(usage, result.rawUsage);
  let parsed = parseModelJson(result.text);
  if (parsed === null) parsed = parseModelJson(result.text.replace(/^\s*\`\`\`[a-z]*\s*/, '').replace(/\`\`\`\s*$/, ''));
  let issues = validateTarotInterpretation(parsed, input);
  let repairCount = 0;
  if (!isOk(parsed, issues)) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + issues.map((i) => i.code).join('; ') + ')。修复:drawId 必须为盘面 drawId;featureIds 只能用白名单;ruleIds 只能从 knowledge_entries 复制(仅 tarot.*);不得抽牌/换牌/改正逆位;只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 3000, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
    issues = validateTarotInterpretation(parsed, input);
  }
  if (!isOk(parsed, issues)) {
    throw new Error('Tarot interpretation 校验失败: ' + issues.map((i) => i.code).slice(0, 5).join(', '));
  }
  const interp = parsed as TarotInterpretation;
  // drawId/chartId 是盘面事实,由 pipeline 确定性写入(§27)
  interp.drawId = input.draw.drawId;
  interp.chartId = input.chartId;
  const consistencyIssues = checkTarotConsistency(input.draw, input.features, interp);
  const hasError = consistencyIssues.some((i) => i.severity === 'error');
  const sources: TarotCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
  interp.sources = sources;
  interp.metadata = {
    model: result.model, provider: provider.name,
    skillVersion: TAROT_SKILL_VERSION, knowledgeVersion: TAROT_KNOWLEDGE_VERSION, interpretationVersion: TAROT_INTERPRETATION_VERSION,
    latencyMs: Date.now() - started,
    checks: { consistencyPass: !hasError, citationPass: true },
  };
  if (hasError) {
    throw new Error('Tarot consistency 检查失败: ' + consistencyIssues.map((i) => i.code).join(', '));
  }
  return { interpretation: interp, evidence: evidence.items, usage };
}

function validateTarotInterpretation(parsed: unknown, input: TarotInterpretInput) {
  const issues: Array<{ code: string; message: string }> = [];
  if (!parsed || typeof parsed !== 'object') return [{ code: 'INVALID_JSON', message: '非对象' }];
  const o = parsed as Record<string, unknown>;
  if (typeof o.summary !== 'object' || !(o.summary as Record<string, unknown>).content) issues.push({ code: 'MISSING_SUMMARY', message: '' });
  if (!Array.isArray(o.positions) || o.positions.length === 0) issues.push({ code: 'MISSING_POSITIONS', message: '' });
  if (o.method !== 'tarot') issues.push({ code: 'WRONG_METHOD', message: '' });
  return issues;
}

function isOk(parsed: unknown, issues: Array<{ code: string; message: string }>) {
  return Boolean(parsed && typeof parsed === 'object' && issues.length === 0);
}