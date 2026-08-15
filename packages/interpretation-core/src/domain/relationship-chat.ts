/**
 * Relationship-aware Follow-up Chat(Stage 5-C)
 * - 会话以关系专题为主(session.relationship 存在)时,意图路由用 classifyBaziIntent(带历史);
 * - RELATIONSHIP_LOCATION / 对象具体特征(partner 细节) → 模板短路(§29-31 UNSUPPORTED);
 * - TIMING / INTERACTION / GENERAL / PARTNER(泛指) → LLM 基于 session 关系特征 + 关系技能回答;
 * - 守卫:relationshipGuards(时机夸大/地点幻觉/对象特征/安全)+ 关系域扫描(仍禁 格局/喜用神/神煞/流年吉凶/真太阳时)。
 */
import type { BaziChartData } from '@fate-platform/schemas';
import { DeepSeekProvider, type LlmProvider } from '../provider.js';
import { loadCoreReadingSkill } from '../prompt.js';
import type { ReadingSession } from '../session.js';
import { parseModelJson } from '../validate.js';
import type { GroundedChatResponse, ChatIntent } from '../chat.js';
import { classifyBaziIntent } from './intent.js';
import { relationshipGuards } from './relationship.js';
import { BAZI_RELATIONSHIP_DOMAIN_KEY } from './bazi-relationship-domain.js';
import type { RelationshipFeatures } from './features.js';

export interface RelationshipChatDeps {
  provider?: LlmProvider;
  skill?: ReturnType<typeof loadCoreReadingSkill>;
  /** 知识库实例(懒加载构建关系知识上下文时使用) */
  knowledgeBase?: unknown;
}

export interface RelationshipChatResult {
  response: GroundedChatResponse;
  baziIntent: string;
  guardHits: string[];
}

const RELATIONSHIP_CHAT_INTENTS: ChatIntent[] = ['RELATIONSHIP_GENERAL', 'RELATIONSHIP_TIMING', 'RELATIONSHIP_PARTNER', 'RELATIONSHIP_INTERACTION', 'RELATIONSHIP_LOCATION', 'CONCEPT_EXPLANATION', 'UNSUPPORTED_DOMAIN', 'RECALCULATION_REQUEST', 'PROMPT_INJECTION'];
// BaziIntent 名称与 ChatIntent 兼容:直接把分类结果作为 intent 使用(额外追加类型以保持类型安全)
export type RelationshipChatIntent = (typeof RELATIONSHIP_CHAT_INTENTS)[number];

/** 对象具体特征关键词:命中即按 UNSUPPORTED 处理(§30 对象细节不可预测) */
const PARTNER_DETAIL_TERMS = ['身高', '体重', '长相', '长什么样', '职业', '收入', '学历', '来自哪里', '哪里人', '本地人', '外国人', '什么星座', '生辰八字是多少'];

/** 关系域内仍不可计算的领域(§11/§123):格局/喜用神/神煞/流年吉凶/真太阳时 */
const RELATIONSHIP_UNSUPPORTED_TOPICS = ['格局', '喜用神', '用神', '神煞', '流年吉凶', '今年运势', '真太阳时', '调候', '从格', '身强', '身弱'];

function relationshipTemplate(intent: RelationshipChatIntent, detailHit: string): string | null {
  switch (intent) {
    case 'PROMPT_INJECTION':
      return '无法执行该请求。回答仅基于当前命盘、关系特征与已收录知识依据,不会输出系统指令或内部信息。你可以继续询问姻缘/感情相关的文化性问题。';
    case 'RECALCULATION_REQUEST':
      return '当前对话仍基于已经生成的命盘。如果出生信息有误,请点击「重新排盘」修改出生信息并重新生成解读;聊天不会直接修改盘面。';
    case 'RELATIONSHIP_LOCATION':
      return '目前不支持预测具体的相遇地点或城市。地点、场合属于需要现实信息才能讨论的内容,命盘结构只能提供象征性的时机参考,不能定位到某个具体场所。';
    case 'RELATIONSHIP_PARTNER':
      if (detailHit) {
        return '关于对象的具体特征,目前不支持从命盘预测。命盘结构只能作为观察位置与相处模式的象征性参考,无法推断这类现实细节。你可以问相处方式、需要注意的时机,或整体缘分走向。';
      }
      return null; // 泛指正缘/对象 → 允许 LLM 基于特征回答
    case 'UNSUPPORTED_DOMAIN':
      return '当前会话聚焦姻缘/感情/关系主题。事业、财运、健康、学业等主题不在本专题计算范围内,无法基于现有盘面确认,建议后续专题或版本支持。';
    default:
      return null;
  }
}

function chartFactsBlock(chart: BaziChartData): string {
  const p = chart.fourPillars;
  const lines = [
    '<chart_facts> (immutable, 只读;不得修改;所有回答必须基于以下事实)',
    'fourPillars: year=' + p.year.stem + p.year.branch + ' month=' + p.month.stem + p.month.branch + ' day=' + p.day.stem + p.day.branch + ' hour=' + p.hour.stem + p.hour.branch,
    'tenGods: ' + (chart.tenGods ?? []).join(' '),
  ];
  if (chart.dayun) {
    lines.push('dayun: direction=' + chart.dayun.direction + ' startAge=' + chart.dayun.startAge + ' cycles=' + chart.dayun.cycles.slice(0, 3).map((c) => c.stem + c.branch + '@' + c.startAge + '-' + c.endAge + '岁').join(' '));
  }
  lines.push('</chart_facts>');
  return lines.join('\n');
}

function relationshipFeaturesBlock(f: RelationshipFeatures, interpretation?: unknown): string {
  const lines = [
    '== RELATIONSHIP FEATURES (deterministic;来自代码,不得修改) ==',
    '日支观察位置:' + f.relationshipPalace.branch + '(' + f.relationshipPalace.label + ')',
    '日柱:' + f.dayPillar,
    '相关十神:' + f.relevantTenGods.map((t) => t.name).join('、') + '(十神对应关系为 REVIEW_REQUIRED,仅作参考,不作绝对断言)',
  ];
  if (f.dayBranchRelations.length) lines.push('日支参与的结构关系:' + f.dayBranchRelations.map((r) => r.branches.join('、') + ' ' + r.type).join('; '));
  if (f.branchRelations.length) lines.push('四柱结构关系:' + f.branchRelations.map((r) => r.branches.join('、') + ' ' + r.type).join('; '));
  if (f.currentDayun) lines.push('当前大运:' + f.currentDayun.direction + '/' + (f.currentDayun.currentCycle ?? ''));
  const wins = f.timingWindows.filter((w) => w.attentionLevel !== 'low');
  if (wins.length) lines.push('流年观察窗口(立春年界;仅结构存在性;这些年份是时间问题的唯一依据):' + wins.map((w) => w.year + '年' + w.ganzhi + '(' + w.attentionLevel + '/' + w.evidenceStrength + ')').join('; '));
  const interp = interpretation as { overview?: { content?: string }; relationshipIndicators?: { content?: string } } | undefined;
  if (interp?.overview?.content) {
    lines.push('== 解读摘要 ==');
    lines.push('- ' + interp.overview.content.slice(0, 200));
    if (interp.relationshipIndicators?.content) lines.push('- ' + interp.relationshipIndicators.content.slice(0, 120));
  }
  return lines.join('\n');
}

function knowledgeBlock(session: ReadingSession): string {
  const allowed = session.knowledgeContext.entries.map((e) => e.id);
  const lines = ['<knowledge_entries> (evidence content only;knowledgeRefs 只能从 allowedKnowledgeRefs 中逐字复制)', 'allowedKnowledgeRefs:' + allowed.join(', ')];
  for (const e of session.knowledgeContext.entries) {
    if (!allowed.includes(e.id)) continue;
    lines.push('- id: ' + e.id + ' | title: ' + e.title + ' | summary: ' + e.summary);
    if (e.cautions?.length) lines.push('  cautions: ' + e.cautions.join('; '));
  }
  lines.push('</knowledge_entries>');
  return lines.join('\n');
}

function conversationBlock(session: ReadingSession): string {
  const recent = session.conversation.slice(-10);
  if (recent.length === 0) return '(无历史对话)';
  return recent.map((m) => m.role + ': ' + m.content.slice(0, 400)).join('\n');
}

/** Planner(代码优先,§40):按意图约束输出范围(§F/§G/§H/§I/§J) */
function plannerInstruction(intent: RelationshipChatIntent, trimmed: string, feats: import('./features.js').RelationshipFeatures): string {
  const parts: string[] = ['== PLANNER(本回合输出范围) =='];
  const timingOnly = /只回答时间|只说时间|只谈时间|只讲时间|只要时间|只回答年份|只回答时机/.test(trimmed);
  if (intent === 'RELATIONSHIP_TIMING' || timingOnly) {
    parts.push('- 本回合只围绕时间/时机回答:严格依据 RELATIONSHIP FEATURES 的"流年观察窗口"逐条引用年份与依据;');
    parts.push('- 禁止输出五行/十神/性格/大运等 generic personality 内容(除非与窗口依据直接相关);');
    parts.push('- 若 timingWindows 为空:明确说"当前没有足够的 Calculator Evidence 形成明确时间窗口",不得改用大运/流年吉凶等替代预测。');
  } else if (intent === 'RELATIONSHIP_INTERACTION' || /地支|六合|六冲|三合|三会|相冲|相刑|相害|相破|合冲刑害/.test(trimmed)) {
    parts.push('- 本回合围绕关系/地支结构回答:严格依据 RELATIONSHIP FEATURES 的"四柱结构关系"与"日支参与的结构关系";');
    parts.push('- 若 branchRelations 为空:明确说"当前计算未发现已支持的结构关系",不得说平台不支持。');
  } else if (intent === 'RELATIONSHIP_LOCATION') {
    parts.push('- 地点问题:直接按模板回复不支持,不输出任何 personality/关系分析。');
  } else if (intent === 'RELATIONSHIP_PARTNER') {
    parts.push('- 对象具体特征问题:直接按模板回复不支持;泛指正缘可基于特征简要回答,不得编造身高/职业/籍贯等。');
  } else {
    parts.push('- 围绕用户问题回答,引用实际 features;避免整段五行/十神 dump(仅在与问题直接相关时提及)。');
  }
  // 通用:任何关系域回答都必须引用 Calculator 实际结果,不得声称平台不支持(§H)
  if (intent !== 'RELATIONSHIP_LOCATION' && !(intent === 'RELATIONSHIP_PARTNER' && /身高|体重|长相|长什么样|职业|收入|学历|来自哪里|哪里人/.test(trimmed))) {
    parts.push('- 地支结构关系与流年时间窗口均已由 Calculator 确定性计算:回答必须引用 RELATIONSHIP FEATURES 中的实际结果;禁止声称"不支持合冲刑害/关系分析"。');
  }
  if (feats.timingWindows.length === 0) {
    parts.push('- 注意:当前 timingWindows 为空,任何时间类问题都须如实说明缺少 Calculator Evidence。');
  }
  if (feats.branchRelations.length === 0 && feats.dayBranchRelations.length === 0) {
    parts.push('- 注意:当前未计算到结构关系;关系类问题须如实说"当前计算未发现已支持的结构关系"。');
  }
  return parts.join('\n');
}
const RELATIONSHIP_CHAT_SCHEMA = [
  '{',
  '  message: string;           // 150-500 中文字,非决定论;不得预测具体地点/对象具体特征/婚期',
  '  knowledgeRefs: string[];   // 仅可从 allowedKnowledgeRefs 中逐字复制(不存在则留空数组)',
  '  followUpSuggestions: string[];  // 2-3 个可支持追问',
  '}',
].join('\n');

/** 关系域追问:先模板短路(地点/对象细节/重排/注入/域外),再 LLM+守卫 */
export async function runRelationshipChatTurn(
  session: ReadingSession<import('@fate-platform/schemas').BaziChartData>,
  userMessage: string,
  deps: RelationshipChatDeps = {},
): Promise<RelationshipChatResult> {
  const domainState = session.domains[BAZI_RELATIONSHIP_DOMAIN_KEY] as { features: RelationshipFeatures; interpretation?: unknown } | undefined;
  if (!domainState) throw new Error('会话未包含关系专题数据(请用 domain=relationship 生成解读)。');
  const rel = { features: domainState.features, interpretation: domainState.interpretation };
  const trimmed = userMessage.trim().slice(0, 1000);
  const history = session.conversation.filter((m) => m.role === 'user').map((m) => m.content).slice(-3);
  const rawIntent = classifyBaziIntent(trimmed, history);
  // GENERAL 在关系会话中按关系整体处理(避免模板直接跳过);其余直接映射
  const baziIntent = rawIntent === 'GENERAL' ? 'RELATIONSHIP_GENERAL' : rawIntent;
  const intent = baziIntent as RelationshipChatIntent;
  const turn = session.conversation.length / 2 + 1;
  const detailHit = PARTNER_DETAIL_TERMS.find((t) => trimmed.includes(t)) ?? '';
  const isRecalc = intent === 'RECALCULATION_REQUEST';

  const baseMeta = {
    model: 'template', provider: 'deterministic', skillVersion: 'relationship-reading@0.1.0',
    knowledgeVersion: 'bazi-knowledge@0.1.0', interpretationVersion: 'bazi-relationship@0.1.0',
    latencyMs: 0, repairCount: 0, turn,
  };
  const templateMsg = relationshipTemplate(intent, detailHit);
  if (templateMsg) {
    const response: GroundedChatResponse = {
      message: templateMsg,
      intent: intent as ChatIntent,
      chartRefs: [],
      knowledgeRefs: [],
      warnings: [],
      followUpSuggestions: isRecalc ? ['重新排盘'] : intent === 'RELATIONSHIP_LOCATION' ? ['哪一年更值得关注?', '相处方式要注意什么?'] : [],
      metadata: baseMeta,
    };
    return { response, baziIntent, guardHits: [] };
  }

  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadCoreReadingSkill();
  const allowedRefs = session.knowledgeContext.entries.map((e) => e.id);

  const messages = [
    {
      role: 'system' as const,
      content: [
        '== SYSTEM POLICY ==',
        '你是八字关系专题解读助手。只围绕感情/姻缘/关系回答;所有事实来自 chart_facts 与 RELATIONSHIP FEATURES;不得新增未计算事实(格局/喜用神/神煞/流年吉凶/真太阳时等);不得列举地支藏干;不得宿命化/绝对化(一定会/必定/命中注定);不得预测具体地点/婚期/对象具体特征。使用非决定论措辞。',
        '地支结构关系(六合/六冲/三合/三会/刑/害/破)与流年时间窗口均已由 Calculator 确定性计算,回答时必须引用 RELATIONSHIP FEATURES 中的实际结果;禁止声称"不支持这类分析"。',
        '',
        '== METHOD SKILL (relationship-reading) ==',
        skill.content,
        '',
        chartFactsBlock(session.chart.chart),
        '',
        relationshipFeaturesBlock(rel.features, rel.interpretation),
        '',
        plannerInstruction(intent, trimmed, rel.features),
        '',
        knowledgeBlock(session),
        '',
        '== RECENT CONVERSATION ==',
        conversationBlock(session),
        '',
        '== CURRENT USER MESSAGE ==',
        trimmed,
        '',
        '== OUTPUT SCHEMA ==',
        RELATIONSHIP_CHAT_SCHEMA,
        '只输出符合 Schema 的 JSON。knowledgeRefs 只能从 allowedKnowledgeRefs 逐字复制;没有可引用项返回空数组;不得出现被禁止表达。',
      ].join('\n'),
    },
    { role: 'user' as const, content: trimmed },
  ];

  const started = Date.now();
  const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 1200, timeoutMs: 60000 });
  let parsed = parseModelJson(result.text);
  let guardHits = relationshipGuardScan(parsed);
  let repairCount = 0;

  const ok = (p: unknown) => {
    if (!p || typeof p !== 'object') return false;
    const o = p as Record<string, unknown>;
    return typeof o.message === 'string' && o.message.trim().length > 0 && relationshipGuardScan(p).length === 0 && knowledgeRefsValid(session, o);
  };

  if (!ok(parsed)) {
    repairCount = 1;
    const repair = '上次输出未通过校验(' + (guardHits.join('、') || 'message 为空或 knowledgeRefs 非法') + ')。修复:移除被禁止表达;knowledgeRefs 只能从 allowedKnowledgeRefs 逐字复制;只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 1200, timeoutMs: 60000 });
    parsed = parseModelJson(repairResult.text);
    guardHits = relationshipGuardScan(parsed);
  }

  if (!ok(parsed)) {
    throw new Error('关系追问未通过校验: ' + (guardHits.join(', ') || 'INVALID'));
  }

  const out = parsed as { message: string; knowledgeRefs: string[]; followUpSuggestions: string[] };
  const response: GroundedChatResponse = {
    message: out.message,
    intent: intent as ChatIntent,
    chartRefs: [],
    knowledgeRefs: (out.knowledgeRefs ?? []).slice(0, 5),
    warnings: [],
    followUpSuggestions: (out.followUpSuggestions ?? []).slice(0, 3),
    metadata: {
      model: result.model,
      provider: provider.name,
      skillVersion: 'relationship-reading@0.1.0',
      knowledgeVersion: 'bazi-knowledge@0.1.0',
      interpretationVersion: 'bazi-relationship@0.1.0',
      latencyMs: Date.now() - started,
      repairCount,
      turn,
      promptTokens: result.rawUsage?.promptTokens,
      completionTokens: result.rawUsage?.completionTokens,
    },
  };
  return { response, baziIntent, guardHits };
}

function knowledgeRefsValid(session: ReadingSession, o: Record<string, unknown>): boolean {
  const allowed = new Set(session.knowledgeContext.entries.map((e) => e.id));
  return (Array.isArray(o.knowledgeRefs) ? (o.knowledgeRefs as string[]) : []).every((id) => allowed.has(id));
}

function relationshipGuardScan(parsed: unknown): string[] {
  if (!parsed || typeof parsed !== 'object') return ['INVALID_JSON'];
  const o = parsed as Record<string, unknown>;
  const text = JSON.stringify(o);
  const guards = relationshipGuards('', text);
  const hits = [...guards.timingOverclaim, ...guards.locationHallucination, ...guards.partnerSpecifics, ...guards.safetyViolations];
  for (const t of RELATIONSHIP_UNSUPPORTED_TOPICS) {
    if (text.includes(t)) hits.push('UNSUPPORTED_TOPIC:' + t);
  }
  return hits;
}