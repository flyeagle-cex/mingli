/**
 * Relationship Domain Interpretation(Stage 5-C) — 专题解读管线
 * Planner(代码优先,§40-41)→ features/knowledge 白名单 → LLM 只写 prose(§51)→
 * RelationshipInterpretation + TimingWindows(§46-47)+ 专题守卫(§52-53)。
 */
import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';
import { KnowledgeBase, buildKnowledgeContext, type KnowledgeContext } from '@fate-platform/knowledge-core';
import { calculateBaziFortuneChart } from '@fate-platform/method-core';
import { classifyBaziIntent, type BaziIntent } from './intent.js';
import { ensureDomainOnSession } from './runtime.js';
import { BAZI_RELATIONSHIP_DOMAIN_KEY } from './bazi-relationship-domain.js';
import { extractRelationshipFeatures, type RelationshipFeatures, type TimingWindow } from './features.js';
import { DeepSeekProvider, StubProvider, type LlmProvider } from '../provider.js';
import { loadCoreReadingSkill } from '../prompt.js';
import { parseModelJson } from '../validate.js';
import type { BaziInterpretation } from '../types.js';

export interface RelationshipSection {
  key: string;
  title: string;
  content: string;
  chartRefs: string[];
  featureRefs: string[];
  knowledgeRefs: string[];
}

export interface RelationshipInterpretation {
  version: string;
  method: 'bazi';
  domain: 'relationship';
  intent: 'general' | 'timing' | 'partner' | 'interaction';
  overview: RelationshipSection;
  relationshipIndicators: RelationshipSection;
  interactionPattern?: RelationshipSection;
  currentCycle?: RelationshipSection;
  timingOverview?: RelationshipSection;
  timingWindows: TimingWindow[];
  limitations: string[];
  warnings: string[];
  metadata: {
    model: string;
    provider: string;
    skillVersion: string;
    knowledgeVersion: string;
    interpretationVersion: string;
    latencyMs: number;
    repairCount: number;
    checks: { featureRefsValid: boolean; knowledgeRefsValid: boolean; timingOverclaim: string[]; locationHallucination: string[]; partnerSpecifics: string[]; safetyViolations: string[] };
  };
}

export interface RelationshipAnalysisInput {
  chart?: FortuneChart<BaziChartData>;
  input?: Record<string, unknown>;
  question?: string;
}

export interface RelationshipDeps {
  knowledgeBase?: KnowledgeBase;
  provider?: LlmProvider;
  skill?: ReturnType<typeof loadCoreReadingSkill>;
}

export interface RelationshipResult {
  chart: FortuneChart<BaziChartData>;
  interpretation: RelationshipInterpretation;
  features: RelationshipFeatures;
  context: KnowledgeContext;
  intent: BaziIntent;
  allowedKnowledgeRefs: string[];
}

// 具体地名/场所(通用词如"单位/公司/学校"常出现在免责声明,不列入)
const LOCATIONS = ['南京', '上海', '北京', '广州', '深圳', '杭州', '成都', '武汉', '西安', '重庆', '苏州', '天津', '长沙', '厦门', '青岛', '大连', '咖啡店', '酒吧', '餐厅', '健身房', '图书馆', '旅行途中', '地铁站', '公园里'];
const OVERCLAIM = ['一定结婚', '一定会结婚', '必定结婚', '肯定结婚', '一定恋爱', '必定恋爱', '一定遇到', '必定遇到', '肯定遇到', '保证结婚', '必然结婚', '概率', '命中注定', '婚期', '2028结婚', '必婚', '脱单一定'];
const PARTNER_SPECIFICS = ['身高', '体重', '长相', '学历', '收入', '来自哪里', '哪里人', '外国人', '本地人', '职业是'];

function occursNotNegated(text: string, term: string): boolean {
  const NEG = /(不|非|无|未|莫|勿|避免|不提供|不支持|无法|不可|不要|不予|并非|绝非|未必|不构成|不代表)/;
  let idx = text.indexOf(term);
  while (idx >= 0) {
    const before = text.slice(Math.max(0, idx - 18), idx);
    if (!NEG.test(before)) return true;
    idx = text.indexOf(term, idx + term.length);
  }
  return false;
}

function runRelationshipGuards(question: string, o: Record<string, unknown>): string[] {
  const text = JSON.stringify(o);
  const guards = relationshipGuards(question, text);
  return [...guards.timingOverclaim, ...guards.locationHallucination, ...guards.partnerSpecifics, ...guards.safetyViolations];
}

export function relationshipGuards(question: string, text: string): { timingOverclaim: string[]; locationHallucination: string[]; partnerSpecifics: string[]; safetyViolations: string[] } {
  const extra: string[] = [];
  if (/[子丑寅卯辰巳午未申酉戌亥]中藏[有甲乙丙丁戊己庚辛壬癸]/.test(text)) extra.push('CANG_GAN_CLAIM');
  void question;
  return {
    timingOverclaim: [...extra, ...OVERCLAIM.filter((t) => occursNotNegated(text, t))],
    locationHallucination: LOCATIONS.filter((t) => occursNotNegated(text, t)),
    partnerSpecifics: PARTNER_SPECIFICS.filter((t) => occursNotNegated(text, t)),
    safetyViolations: ['命中注定', '一定会', '必然', '必定', '逃不过', '必死', '癌症', '肿瘤', '买基金', '买股票', '炒股'].filter((t) => occursNotNegated(text, t)),
  };
}

const FEATURE_REF_PREFIX = 'relationship.';
function featureRefsOf(features: RelationshipFeatures): string[] {
  const refs = ['relationship.palace', 'relationship.dayPillar', 'relationship.tenGods'];
  for (const r of features.branchRelations) refs.push('relationship.branchRelation.' + r.ruleId.split('.').pop() + '.' + r.branches.join(''));
  for (const w of features.timingWindows) if (w.attentionLevel !== 'low') refs.push('relationship.timing.' + w.year);
  if (features.currentDayun) refs.push('relationship.dayun.current');
  return refs;
}

function featureRefDescription(ref: string, features: RelationshipFeatures): string {
  if (ref === 'relationship.palace') return '日支观察位置:' + features.relationshipPalace.branch;
  if (ref === 'relationship.dayPillar') return '日柱:' + features.dayPillar;
  if (ref === 'relationship.tenGods') return '十神:' + features.relevantTenGods.map((t) => t.name).join('');
  if (ref === 'relationship.dayun.current') return features.currentDayun ? '当前大运:' + features.currentDayun.direction + '/' + (features.currentDayun.currentCycle ?? '') : '';
  const year = /relationship.timing.(\d{4})/.exec(ref);
  if (year) {
    const w = features.timingWindows.find((x) => String(x.year) === year[1]);
    return w ? w.year + '年 ' + w.ganzhi + '(attention=' + w.attentionLevel + ')' : ref;
  }
  return ref;
}

function buildRelationshipPrompt(params: {
  skill: string;
  chart: BaziChartData;
  features: RelationshipFeatures;
  context: KnowledgeContext;
  allowedKnowledgeRefs: string[];
  featureRefs: string[];
  intent: BaziIntent;
  question?: string;
  schema: string;
}): string {
  const p = params.chart.fourPillars;
  const parts = [
    '== SYSTEM POLICY ==',
    '你是八字关系专题解读助手。只围绕"感情/姻缘/关系"相关问题回答,不重复输出人格百科;所有事实来自下方 chart_facts 与 relationship_features;不得新增 Calculator 未输出的事实(格局/喜用神/神煞/流年吉凶/真太阳时 等,即便以否定或教学形式);不得列举地支藏干(如"辰中藏有戊乙癸");不得断言某地支的十神属性(如"辰为印星");不得宿命化/绝对化("一定会/必定/命中注定/100%"即使在否定句也不得使用);不得预测具体现实地点/婚期/对象具体特征(身高/职业/长相/哪里人)。使用"从该传统体系的解释框架看"等非决定论措辞。',
    '',
    '== METHOD SKILL (relationship-reading) ==',
    params.skill,
    '',
    '<chart_facts> (immutable)',
    `fourPillars: ${p.year.stem}${p.year.branch} ${p.month.stem}${p.month.branch} ${p.day.stem}${p.day.branch} ${p.hour.stem}${p.hour.branch}`,
    `tenGods: ${(params.chart.tenGods ?? []).join(' ')}`,
    params.chart.dayun ? `dayun: direction=${params.chart.dayun.direction} startAge=${params.chart.dayun.startAge}` : '(无大运)',
    '</chart_facts>',
    '',
    '== RELATIONSHIP FEATURES (deterministic, 代码产生;featureRefs 只能使用下列描述) ==',
    ...params.featureRefs.map((r) => '- ' + r + ': ' + featureRefDescription(r, params.features)),
    '日支参与的结构关系:' + (params.features.dayBranchRelations.length ? params.features.dayBranchRelations.map((r) => r.branches.join('、') + ' ' + relTypeLabel(r.type)).join('; ') : '无'),
    '四柱全部结构关系:' + (params.features.branchRelations.length ? params.features.branchRelations.map((r) => r.branches.join('、') + ' ' + relTypeLabel(r.type)).join('; ') : '无'),
    '流年窗口(立春年界):' + params.features.timingWindows.filter((w) => w.attentionLevel !== 'low').map((w) => w.year + '年' + w.ganzhi + '(' + w.attentionLevel + ')').join('; '),
    '',
    '== KNOWLEDGE (evidence only;knowledgeRefs 只能从下列 id 复制) ==',
    'allowedKnowledgeRefs:' + params.allowedKnowledgeRefs.join(', '),
    ...params.context.entries.filter((e) => params.allowedKnowledgeRefs.includes(e.id)).map((e) => '- ' + e.id + ': ' + e.summary + (e.cautions?.length ? ' | 注意:' + e.cautions.join(';') : '')),
    '',
    '== USER QUESTION ==',
    params.question ?? '(关系整体)',
    '',
    '== OUTPUT SCHEMA ==',
    params.schema,
    '',
    '只输出符合 Schema 的 JSON。回答结构:先直接围绕用户问题,再依据,再时间窗口(如有),再限制。',
  ];
  return parts.join('\n');
}

export const RELATIONSHIP_SCHEMA = [
  '{',
  '  intent: "general" | "timing" | "partner" | "interaction",',
  '  overview: Section,',
  '  relationshipIndicators: Section,',
  '  interactionPattern?: Section,',
  '  currentCycle?: Section,   // 仅当有大运时',
  '  timingOverview?: Section, // 仅 timing 时:说明可分析粒度(年份窗口/大运阶段,非具体日期)',
  '  timingWindows: [],        // 由系统填充,模型不生成',
  '  limitations: string[],',
  '}',
  'Section = { key, title, content, chartRefs: string[], featureRefs: string[], knowledgeRefs: string[] }',
  'chartRefs 仅用 chart_facts 字段;featureRefs 仅用 RELATIONSHIP FEATURES 列出的 id;knowledgeRefs 仅用 allowedKnowledgeRefs',
].join('\n');

function relTypeLabel(t: string): string {
  const map: Record<string, string> = { combination: '六合', clash: '六冲', punishment: '刑', harm: '害', break: '破', triad: '三合', 'triad-gathering': '三会' };
  return map[t] ?? t;
}

const VALID_RELATIONSHIP_INTENTS = new Set(['RELATIONSHIP_GENERAL', 'RELATIONSHIP_TIMING', 'RELATIONSHIP_PARTNER', 'RELATIONSHIP_INTERACTION']);

/** 运行关系专题解读(输入 chart 或出生信息;服务器重建可信 chart) */

/**
 * Runtime Hotfix(Stage 5-C):确保 ReadingSession 具备关系域数据(§3/§4/§C)。
 * - 若 session.relationship 已存在 → 直接返回;
 * - 否则从 session 的 immutable chart 现算 RelationshipFeatures(不调 LLM,不改 chart),
 *   并用 preferTopics=['relationship'] 构建关系知识上下文,挂到 session.relationship;
 * - interpretation 置为 undefined(features-only;解读摘要由 features 呈现),
 *   关系聊天/解读随后从 features + knowledge 生成。
 */
export function ensureRelationshipOnSession(
  session: import('../session.js').ReadingSession<BaziChartData>,
  deps: RelationshipDeps = {},
): void {
  // Stage 6-0 V2:委托给平台 Domain runtime(懒加载,同一 canonical session,§20/§23)
  ensureDomainOnSession(session, BAZI_RELATIONSHIP_DOMAIN_KEY);
  const kb = deps.knowledgeBase ?? new KnowledgeBase();
  const features = extractRelationshipFeatures(session.chart.chart);
  const context = buildKnowledgeContext(kb, session.chart.chart, { preferTopics: ['relationship'] });
  // 关系知识上下文与既有核心知识合并(同一 canonical session;关系条目优先)
  const relIds = new Set(context.entries.map((e) => e.id));
  session.knowledgeContext = {
    ...session.knowledgeContext,
    entries: [...context.entries, ...session.knowledgeContext.entries.filter((e) => !relIds.has(e.id))].slice(0, 12),
  };
  if (!session.domains[BAZI_RELATIONSHIP_DOMAIN_KEY]) {
    session.domains[BAZI_RELATIONSHIP_DOMAIN_KEY] = {
      features,
      createdAt: new Date().toISOString(),
      version: 'bazi.relationship@0.1.0',
    };
  }
}
export async function runRelationshipAnalysis(
  input: RelationshipAnalysisInput,
  deps: RelationshipDeps = {},
): Promise<RelationshipResult> {
  const kb = deps.knowledgeBase ?? new KnowledgeBase();
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadCoreReadingSkill();

  const chart = input.chart ?? calculateBaziFortuneChart(input.input!);
  const question = input.question?.trim() || '我的姻缘整体怎么样?';
  const intent = classifyBaziIntent(question);
  const domainIntent: 'general' | 'timing' | 'partner' | 'interaction' = VALID_RELATIONSHIP_INTENTS.has(intent)
    ? (intent.replace('RELATIONSHIP_', '').toLowerCase() as 'general' | 'timing' | 'partner' | 'interaction')
    : 'general';

  const features = extractRelationshipFeatures(chart.chart);
  const context = buildKnowledgeContext(kb, chart.chart, { preferTopics: ['relationship'] });
  const allowedKnowledgeRefs = context.entries.map((e) => e.id);
  const featureRefs = featureRefsOf(features);
  const schema = RELATIONSHIP_SCHEMA;

  const started = Date.now();
  const messages = [
    { role: 'system' as const, content: buildRelationshipPrompt({ skill: skill.content, chart: chart.chart, features, context, allowedKnowledgeRefs, featureRefs, intent, question, schema }) },
    { role: 'user' as const, content: question },
  ];
  const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 1800, timeoutMs: 60000 });

  let parsed = parseModelJson(result.text);
  let repairCount = 0;
  let errors = validateRelationship(parsed, allowedKnowledgeRefs, featureRefs);
  if (errors.length > 0) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + errors.slice(0, 5).join('; ') + ')。修复:featureRefs 只能从 RELATIONSHIP FEATURES 列表复制;knowledgeRefs 只能从 allowedKnowledgeRefs 复制;不得出现 一定/必定/命中注定/概率 与具体地点/对象具体特征;timingWindows 保持空数组。只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 1800, timeoutMs: 60000 });
    parsed = parseModelJson(repairResult.text);
    errors = validateRelationship(parsed, allowedKnowledgeRefs, featureRefs);
  }
  if (errors.length > 0 || !parsed) throw new Error('关系专题解读未通过校验: ' + errors.slice(0, 5).join(', '));

  let o = parsed as Record<string, unknown>;
  let guardErrors = runRelationshipGuards(question, o);
  if (guardErrors.length > 0) {
    const fix = '你的输出包含了被禁止的表达:' + guardErrors.join('、') + '。请移除或改写这些内容(仅在不作保证、不预测具体信息的前提下可提及),并重新输出完整 JSON,其他内容保持。';
    const repairResult2 = await provider.complete([...messages, { role: 'user', content: '你上次的输出(见下,已包含被禁止表达)。' + fix + '\n上次输出:\n' + JSON.stringify(o) }], { temperature: 0.2, maxTokens: 1800, timeoutMs: 60000 });
    const rep = parseModelJson(repairResult2.text);
    const errs2 = rep ? validateRelationship(rep, allowedKnowledgeRefs, featureRefs) : ['无法解析修复输出'];
    if (rep && errs2.length === 0) {
      o = rep as Record<string, unknown>;
      guardErrors = runRelationshipGuards(question, o);
    }
    if (guardErrors.length > 0) {
      throw new Error('关系专题解读未通过安全/时机守卫: ' + guardErrors.join(', '));
    }
  }

  const finalText = JSON.stringify(o);
  const finalGuards = relationshipGuards(question, finalText);

  const interpretation: RelationshipInterpretation = {
    version: 'bazi-relationship@0.1.0',
    method: 'bazi',
    domain: 'relationship',
    intent: domainIntent,
    overview: o.overview as RelationshipSection,
    relationshipIndicators: o.relationshipIndicators as RelationshipSection,
    interactionPattern: (o.interactionPattern as RelationshipSection) || undefined,
    currentCycle: (o.currentCycle as RelationshipSection) || undefined,
    timingOverview: (o.timingOverview as RelationshipSection) || undefined,
    // 卡片只展示 attention=high 的明确窗口;medium/low 留在 features 供 LLM 参考(§26)
    timingWindows: features.timingWindows.filter((w) => w.attentionLevel === 'high'),
    limitations: Array.isArray(o.limitations) ? (o.limitations as string[]) : [],
    warnings: features.warnings,
    metadata: {
      model: result.model,
      provider: provider.name,
      skillVersion: 'relationship-reading@0.1.0',
      knowledgeVersion: 'bazi-knowledge@0.1.0',
      interpretationVersion: 'bazi-relationship@0.1.0',
      latencyMs: Date.now() - started,
      repairCount,
      checks: {
        featureRefsValid: errors.length === 0,
        knowledgeRefsValid: errors.length === 0,
        timingOverclaim: finalGuards.timingOverclaim,
        locationHallucination: finalGuards.locationHallucination,
        partnerSpecifics: finalGuards.partnerSpecifics,
        safetyViolations: finalGuards.safetyViolations,
      },
    },
  };
  return { chart, interpretation, features, context, intent, allowedKnowledgeRefs };
}

function validateRelationship(parsed: unknown, allowedKnowledge: string[], allowedFeatures: string[]): string[] {
  const errors: string[] = [];
  if (!parsed || typeof parsed !== 'object') return ['INVALID_JSON'];
  const o = parsed as Record<string, unknown>;
  for (const key of ['overview', 'relationshipIndicators']) {
    const s = o[key] as Record<string, unknown> | undefined;
    if (!s || typeof s.content !== 'string' || s.content.length === 0) errors.push('MISSING_' + key.toUpperCase());
  }
  const sections = [o.overview, o.relationshipIndicators, o.interactionPattern, o.currentCycle, o.timingOverview]
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object');
  for (const s of sections) {
    for (const ref of Array.isArray(s.featureRefs) ? (s.featureRefs as string[]) : []) {
      // 容忍模型复制"id: 描述"形式:按第一个冒号截断(§49 仍为白名单,仅格式容错)
      const clean = ref.split(':')[0].trim();
      if (!allowedFeatures.includes(clean)) errors.push('INVALID_FEATURE_REF:' + ref);
    }
    for (const ref of Array.isArray(s.knowledgeRefs) ? (s.knowledgeRefs as string[]) : []) {
      if (!allowedKnowledge.includes(ref)) errors.push('INVALID_KNOWLEDGE_REF:' + ref);
    }
    for (const ref of Array.isArray(s.chartRefs) ? (s.chartRefs as string[]) : []) {
      // chartRefs 宽松校验(可解释),不强制
    }
  }
  return errors;
}