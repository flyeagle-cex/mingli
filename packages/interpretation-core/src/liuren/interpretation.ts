/**
 * Liuren Interpretation Pipeline(Stage 6-E,§19/§20)
 * - 输入:chartId + Chart + features + evidence;
 * - Skill 为 instruction layer;LLM 只解释不起课;
 * - consistency guard + citation trace;复用共享 Provider/validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { LiurenChartData, LiurenFeatureSet, LiurenInterpretation, LiurenEvidenceItem, LiurenCitationRef, LiurenInterpretationSection } from '@fate-platform/schemas';
import { DeepSeekProvider, StubProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { retrieveLiurenEvidence } from './retrieval.js';
import { checkLiurenConsistency } from './consistency.js';
import { DECISION_BOUNDARY_POLICY } from '../decision-boundary.js';
import { buildLiurenFactContract, factContractBlock } from '../fact-contract.js';
import { resolveTopic, normalizeInterpretMode, topicPromptBlock, DEPTH_GUIDE } from '../topic-prompt.js';
import { liurenTopicContract } from './topics.js';
import type { TopicId } from '../topic-router.js';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface LiurenInterpretDeps {
  provider?: LlmProvider;
  knowledgeBase?: KnowledgeBase;
  skill?: { path: string; content: string };
}

export interface LiurenInterpretInput {
  chartId: string;
  chart: LiurenChartData;
  features: LiurenFeatureSet;
  mode?: 'concise' | 'standard' | 'deep' | 'detailed' | 'learning';
  /** Stage 6-K,§6:主题(缺省按 question 路由) */
  topic?: TopicId | string;
  question?: string;
}

export const LIUREN_SKILL_VERSION = 'liuren-core-reading@0.1.0';
export const LIUREN_KNOWLEDGE_VERSION = 'liuren-knowledge@0.1.0';
export const LIUREN_INTERPRETATION_VERSION = 'liuren-interpretation@0.1.0';

/** 加载 liuren skill(§WP-F;skills/eastern/liuren/core-reading) */
export function loadLiurenSkill(): { path: string; content: string } {
  const candidates = [
    resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills', 'eastern', 'liuren', 'core-reading', 'SKILL.md'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return { path: p, content: readFileSync(p, 'utf8') };
  }
  throw new Error('liuren SKILL.md 未找到');
}

function chartFactsBlock(chart: LiurenChartData): string {
  const lines: string[] = ['<chart_facts> (immutable, 只读;不得修改;所有解释必须基于以下事实)'];
  lines.push('day_ganzhi: ' + chart.dayGanzhi.stem + chart.dayGanzhi.branch);
  lines.push('hour_ganzhi: ' + chart.hourGanzhi.stem + chart.hourGanzhi.branch);
  lines.push('month_general: ' + chart.monthGeneral.name + '(' + chart.monthGeneral.branch + ')');
  lines.push('zhan_shi: ' + chart.zhanShi + '(' + chart.period + ')');
  lines.push('plates: ' + chart.plates.entries.map((e) => e.earthBranch + ':' + e.heavenBranch).join(' '));
  lines.push('four_lessons: ' + chart.fourLessons.map((l) => l.order + ':' + l.lowerBranch + '/' + l.upperBranch).join(' '));
  const t = chart.transmissions;
  lines.push('transmissions: initial=' + t.initial + ' middle=' + t.middle + ' final=' + t.final + ' faYong=' + t.faYong);
  lines.push('lesson_type: ' + chart.lessonType);
  lines.push('nobleman: ' + chart.nobleman.activeGui + '(' + chart.nobleman.period + ',' + chart.nobleman.direction + ')');
  lines.push('generals: ' + chart.generals.map((g) => g.branch + '=' + g.general).join(' '));
  lines.push('</chart_facts>');
  return lines.join(String.fromCharCode(10));
}

function featuresBlock(features: LiurenFeatureSet): string {
  const lines: string[] = ['== DETERMINISTIC FEATURES (feature layer;不得修改) =='];
  lines.push('lesson_type: ' + features.lessonType);
  lines.push('four_lessons_upper: ' + features.fourLessons.join(','));
  lines.push('transmissions: ' + features.threeTransmissions.initial + ',' + features.threeTransmissions.middle + ',' + features.threeTransmissions.final);
  lines.push('fa_yong: ' + features.faYong);
  lines.push('month_general: ' + features.monthGeneral.name);
  lines.push('nobleman: ' + features.nobleman);
  // Stage 6-J,§25/§29/§30:确定性五行关系(LLM 只能引用,不得自行判断生克)
  const elemZh: Record<string, string> = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
  lines.push('transmission_relations(三传相邻,确定性):');
  for (const r of features.transmissionRelations) {
    lines.push('  ' + r.from + '(' + elemZh[r.fromElement] + ')→' + r.to + '(' + elemZh[r.toElement] + '): ' + r.relation);
  }
  lines.push('lesson_relations(四课上下神,确定性):');
  for (const r of features.lessonRelations) {
    lines.push('  第' + r.order + '课 上' + r.upperBranch + '(' + elemZh[r.upperElement] + ') 下' + r.lowerBranch + '(' + elemZh[r.lowerElement] + '): ' + r.relation + ' (' + r.direction + ')');
  }
  // Stage 6-K:六亲/天将/旬空 —— 只能照抄,严禁自行计算(§26/§30/§31)
  if (features.liuqin) {
    lines.push('transmission_liuqin(只能照抄):');
    lines.push('  初传' + features.liuqin.transmissions[0].branch + '(' + elemZh[features.liuqin.transmissions[0].element] + ') = ' + features.liuqin.transmissions[0].liuqin);
    lines.push('  中传' + features.liuqin.transmissions[1].branch + '(' + elemZh[features.liuqin.transmissions[1].element] + ') = ' + features.liuqin.transmissions[1].liuqin);
    lines.push('  末传' + features.liuqin.transmissions[2].branch + '(' + elemZh[features.liuqin.transmissions[2].element] + ') = ' + features.liuqin.transmissions[2].liuqin);
    lines.push('  lesson_liuqin(四课上神,只能照抄):');
    for (const l of features.liuqin.lessons) {
      lines.push('    第' + l.order + '课上神' + l.upperBranch + ' = ' + l.upperLiuqin);
    }
  }
  if (features.transmissionGenerals) {
    lines.push('transmission_generals(只能照抄): 初传' + features.transmissionGenerals[0].branch + '=' + (features.transmissionGenerals[0].general ?? '无') + '; 中传' + features.transmissionGenerals[1].branch + '=' + (features.transmissionGenerals[1].general ?? '无') + '; 末传' + features.transmissionGenerals[2].branch + '=' + (features.transmissionGenerals[2].general ?? '无'));
  }
  if (features.xunkong) {
    lines.push('xunkong(只能照抄): 旬首=' + features.xunkong.xunStart + '; 空亡=' + features.xunkong.voidBranches.join('') + '; 初传落空=' + features.xunkong.initialVoid + ' 中传落空=' + features.xunkong.middleVoid + ' 末传落空=' + features.xunkong.finalVoid);
  }
  return lines.join(String.fromCharCode(10));
}

function evidenceBlock(evidence: LiurenEvidenceItem[]): string {
  const lines: string[] = ['<knowledge_entries> (evidence only;ruleIds 只能从下列复制;method 只能 liuren.*)'];
  for (const e of evidence) lines.push('- ' + e.ruleId + ' | ' + e.content + ' | source:' + e.sourceRef + ' | status:' + e.reviewStatus);
  lines.push('</knowledge_entries>');
  return lines.join(String.fromCharCode(10));
}

const OUTPUT_SCHEMA = [
  '{',
  '  method: "liuren",',
  '  chartId: string,',
  '  mode: "concise" | "standard" | "deep",',
  '  summary: Section(2-4 句整体点题;不得展开四课/三传细节,不得与各节重复),',
  '  structure: Section[](四课/天地盘结构说明,1-3 节;每节只讲自己主题),',
  '  transmissionsSection: Section(三传:初/中/末/发用;五行关系只引用 transmission_relations),',
  '  generalsSection?: Section,',
  '  limitations: string[],',
  '  warnings: string[],',
  '}',
  'Section = { key, title, content, featureIds: string[], ruleIds: string[], chartRefs: string[] }',
].join(String.fromCharCode(10));

const SYSTEM_POLICY = [
  '== SYSTEM POLICY ==',
  '你是大六壬文化解读助手。只基于 chart_facts 与 DETERMINISTIC FEATURES 解释,绝不起课/重新排盘;',
  '不得新增 Calculator 未输出的事实;不得修改天地盘/四课/三传/月将/贵人/天将/课体;',
  '不得引入 astrology/bazi 或其他方法证据;ruleIds 只能从 knowledge_entries 复制(仅 liuren.*);',
  '使用非决定论措辞(从这一传统解释框架看…);避免 一定会/命中注定/必然 等;',
  '不构成医疗/法律/财务建议;featureIds 只能从 features 白名单精确复制。',
  'Stage 6-J 五行生克(§25/§31):三传/四课之间的生克关系只能逐字引用 DETERMINISTIC FEATURES 的 transmission_relations/lesson_relations;禁止自行计算或声称新的生克关系(如「辰土生寅木」);生克描述必须与确定性关系一致。',
  'Stage 6-K 禁止未计算事实(§34/§36):不得引入 神煞/流年/应期/桃花/驿马 等未计算内容作为事实;六亲(官鬼/父母/兄弟/妻财/子孙)只能照抄 deterministic liuqin;禁止引入八字十神术语(比肩/劫财/食神/伤官/偏财/正财/七杀/正官/偏印/正印)。',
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

export async function runLiurenInterpretation(
  input: LiurenInterpretInput,
  deps: LiurenInterpretDeps = {},
): Promise<{ interpretation: LiurenInterpretation; evidence: LiurenEvidenceItem[]; usage?: ProviderUsage }> {
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadLiurenSkill();
  const topic = resolveTopic(input.topic, input.question);
  const mode = normalizeInterpretMode(input.mode);
  const contract = liurenTopicContract(topic);
  const evidence = retrieveLiurenEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.chart, input.features, { topicId: topic });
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
      factContractBlock(buildLiurenFactContract(input.features)),
      '',
      DEPTH_GUIDE[mode],
      '',
      '== USER ==',
      input.question ?? '(此课整体解读)',
      '',
      'featureIds 白名单(只能从下列精确复制,不得发明):' + input.features.featureIds.join(', '),
      OUTPUT_SCHEMA,
      '只输出符合 Schema 的 JSON。mode=' + mode + ',topic=' + topic + '。',
    ].join(String.fromCharCode(10)) },
    { role: 'user' as const, content: input.question ?? '请解读这课大六壬。' },
  ];
  const started = Date.now();
  // Stage 6-K:按深度给 token 预算(deep 1800-3000 字需要更大输出空间)
  const maxTokens = mode === 'deep' ? 8000 : mode === 'standard' ? 5000 : 1600;
    let usage: ProviderUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
const result = await provider.complete(messages, { temperature: 0.4, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, result.rawUsage);
  let parsed = coerceSections(parseModelJson(result.text));
  if (parsed === null) parsed = parseModelJson(result.text.replace(/^s*```[a-z]*s*/, '').replace(/```s*$/, ''));
  let issues = validateLiurenInterpretation(parsed, input);
  let repairCount = 0;
  let regenCount = 0;
  if (!isOk(parsed, issues)) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + issues.map((i) => i.code).join('; ') + ')。修复:featureIds 只能用白名单;ruleIds 只能从 knowledge_entries 复制(仅 liuren.*);不得修改天地盘/四课/三传;不得起课;五行生克只能引用 transmission_relations/lesson_relations;六亲/天将/旬空只能照抄 deterministic Features;不得引入神煞/流年/应期;topicSections 按 TOPIC sections 输出;只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = coerceSections(parseModelJson(repairResult.text));
    issues = validateLiurenInterpretation(parsed, input);
  }
  if (!isOk(parsed, issues)) {
    throw new Error('Liuren interpretation 校验失败: ' + issues.map((i) => i.code).slice(0, 5).join(', '));
  }
  const interp = parsed as LiurenInterpretation;
  // chartId 是盘面事实,由 pipeline 确定性写入(不信任 LLM 输出;§23)
  interp.chartId = input.chartId;
  const consistencyIssues = checkLiurenConsistency(input.chart, input.features, interp);
  const hasError = consistencyIssues.some((i) => i.severity === 'error');
  const sources: LiurenCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
  interp.sources = sources;
  interp.metadata = {
    model: result.model, provider: provider.name,
    skillVersion: LIUREN_SKILL_VERSION, knowledgeVersion: LIUREN_KNOWLEDGE_VERSION, interpretationVersion: LIUREN_INTERPRETATION_VERSION,
    latencyMs: Date.now() - started,
    checks: { consistencyPass: !hasError, citationPass: true },
  };
  if (hasError) {
    // Stage 6-K,§60:有界再生成(1 次;把具体冲突告诉模型,不允许静默放宽守卫)
    if (regenCount === 0) {
      regenCount = 1;
      const regenMsg = '上次输出通过 JSON 校验但守卫拒绝(' + consistencyIssues.map((i) => i.code + ':' + i.message).slice(0, 4).join('; ') + ')。请按上述具体冲突修正后重新输出完整 JSON:不得修改天地盘/四课/三传;五行生克/六亲/天将/旬空只能照抄 deterministic features;不得引入神煞/流年/应期;只输出 JSON。';
      const regenResult = await provider.complete([...messages, { role: 'user', content: regenMsg }], { temperature: 0.2, maxTokens, timeoutMs: mode === 'deep' ? 90000 : 60000 });
  usage = addProviderUsage(usage, regenResult.rawUsage);
      const regenParsed = coerceSections(parseModelJson(regenResult.text));
      const regenIssues = validateLiurenInterpretation(regenParsed, input);
      if (isOk(regenParsed, regenIssues)) {
        const regenInterp = regenParsed as LiurenInterpretation;
        regenInterp.chartId = input.chartId;
        const regenConsistency = checkLiurenConsistency(input.chart, input.features, regenInterp);
        const regenHasError = regenConsistency.some((i) => i.severity === 'error');
        if (!regenHasError) {
          const regenSources: LiurenCitationRef[] = evidence.items.map((e) => ({ ruleId: e.ruleId, source: e.sourceRef, title: e.ruleId }));
          regenInterp.sources = regenSources;
          regenInterp.metadata = {
            model: regenResult.model, provider: provider.name,
            skillVersion: LIUREN_SKILL_VERSION,
            knowledgeVersion: LIUREN_KNOWLEDGE_VERSION,
            interpretationVersion: LIUREN_INTERPRETATION_VERSION,
            latencyMs: Date.now() - started,
            checks: { consistencyPass: true, citationPass: true },
          };
          return { interpretation: regenInterp, evidence: evidence.items, usage };
        }
      }
    }
    throw new Error('Liuren consistency 检查失败: ' + consistencyIssues.map((i) => i.code).join(', '));
  }
  return { interpretation: interp, evidence: evidence.items, usage };
}

function validateLiurenInterpretation(parsed: unknown, input: LiurenInterpretInput) {
  const issues: Array<{ code: string; message: string }> = [];
  if (!parsed || typeof parsed !== 'object') return [{ code: 'INVALID_JSON', message: '非对象' }];
  const o = parsed as Record<string, unknown>;
  if (typeof o.summary !== 'object' || !(o.summary as Record<string, unknown>).content) issues.push({ code: 'MISSING_SUMMARY', message: '' });
  if (typeof o.transmissionsSection !== 'object' || !(o.transmissionsSection as Record<string, unknown>).content) issues.push({ code: 'MISSING_TRANSMISSIONS', message: '' });
  if (o.method !== 'liuren') issues.push({ code: 'WRONG_METHOD', message: '' });
  return issues;
}

function isOk(parsed: unknown, issues: Array<{ code: string; message: string }>) {
  return Boolean(parsed && typeof parsed === 'object' && issues.length === 0);
}