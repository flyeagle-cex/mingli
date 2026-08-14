/**
 * Interpretation Pipeline(§16 分步骤,单 Provider + 确定性 stages):
 * Feature Selection(代码)→ Knowledge Retrieval(Stage 4 确定性)→ Plan(代码优先)→ Prompt → Provider
 * → JSON parse → Runtime Validate → Consistency/Citation/Safety Check → (repair once) → Result。
 */
import type { BaziChartData, FortuneChart } from '@fate-platform/schemas';
import { KnowledgeBase, buildKnowledgeContext, type KnowledgeContext } from '@fate-platform/knowledge-core';
import { calculateBaziFortuneChart } from '@fate-platform/method-core';
import { runAllChecks, type CheckIssue } from './checks.js';
import { buildInterpretationPlan, type InterpretationPlan } from './planner.js';
import { assemblePrompt, loadCoreReadingSkill, type SkillSource } from './prompt.js';
import { DeepSeekProvider, StubProvider, type LlmProvider } from './provider.js';
import type { BaziInterpretation, InterpretationCitations, InterpretationMetadata, InterpretRequest, InterpretationMode, PublicCitation } from './types.js';
import { parseModelJson, validateInterpretation } from './validate.js';

export const INTERPRETATION_VERSION = 'bazi-interpretation@0.1.0';
export const SKILL_VERSION = 'core-reading@0.1.0';
export const KNOWLEDGE_VERSION = 'bazi-knowledge@0.1.0';
export const SCHEMA_VERSION = 'bazi-interpretation@1';

const MODE_TITLES: Record<InterpretationMode, string> = {
  simple: '简单解读',
  detailed: '详细解读',
  learning: '学习模式',
};

export interface PipelineDeps {
  knowledgeBase?: KnowledgeBase;
  provider?: LlmProvider;
  skill?: SkillSource;
}

export interface PipelineOutput {
  interpretation: BaziInterpretation;
  citations: InterpretationCitations;
  chart: FortuneChart<BaziChartData>;
  context: KnowledgeContext;
  plan: InterpretationPlan;
  issues: CheckIssue[];
  repairUsed: boolean;
}

const OUTPUT_SCHEMA_TEXT = [
  '{',
  '  version: string;',
  '  method: "bazi";',
  '  mode: "simple" | "detailed" | "learning";',
  '  summary: Section;',
  '  selfUnderstanding?: Section;',
  '  learningAndGrowth?: Section;',
  '  relationships?: Section;',
  '  currentCycle?: Section;   // 仅当 chart 含 dayun 时使用,表述须非绝对',
  '  suggestions: Section;',
  '  limitations: string[];',
  '  warnings: string[];',
  '}',
  'Section = { key: string; title: string; content: string; chartRefs: string[]; knowledgeRefs: string[]; confidence?: number }',
  'chartRefs 只能使用: fourPillars / fourPillars.day / fourPillars.month / fourPillars.year / fourPillars.hour / fiveElements / fiveElements.distribution.wood|fire|earth|metal|water / tenGods / tenGods[0..3] / dayun.direction / dayun.startAge / dayun.startDate / dayun.cycles[0..n].stem|branch|startAge|endAge',
  'knowledgeRefs 只能使用 knowledge_entries 中列出的 id',
].join('\n');

function buildMeta(
  provider: LlmProvider,
  model: string,
  latencyMs: number,
  checks: { issues: CheckIssue[]; coverage: number },
): InterpretationMetadata {
  return {
    model,
    provider: provider.name,
    interpretationVersion: INTERPRETATION_VERSION,
    skillVersion: SKILL_VERSION,
    knowledgeVersion: KNOWLEDGE_VERSION,
    schemaVersion: SCHEMA_VERSION,
    latencyMs,
    checks: {
      schemaValid: true,
      citationValid: !checks.issues.some((i) => i.code === 'INVALID_KNOWLEDGE_REF'),
      chartRefsValid: !checks.issues.some((i) => i.code === 'INVALID_CHART_REF'),
      safetyViolations: checks.issues.filter((i) => i.code.startsWith('FATALISTIC') || i.code.startsWith('MEDICAL') || i.code.startsWith('FINANCIAL') || i.code.startsWith('LEGAL') || i.code.startsWith('DISASTER')).map((i) => i.code),
      unsupportedClaims: checks.issues.filter((i) => i.code === 'UNSUPPORTED_CLAIM').map((i) => i.message),
      evidenceCoverage: checks.coverage,
    },
  };
}

function buildCitations(context: KnowledgeContext): InterpretationCitations {
  const knowledge: PublicCitation[] = context.entries.map((e) => ({
    knowledgeId: e.id,
    title: e.title,
    sources: e.sources
      .map((sid) => {
        const s = context.sources.find((x) => x.id === sid);
        return s ? { name: s.title, license: s.license } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x)),
  }));
  return { knowledge };
}

/** 运行完整解释管线;失败抛错(不伪造 fallback,§55-56) */
export async function runInterpretationPipeline(
  req: InterpretRequest,
  deps: PipelineDeps = {},
): Promise<PipelineOutput> {
  if (!['simple', 'detailed', 'learning'].includes(req.mode)) {
    throw new Error('非法 mode,应为 simple/detailed/learning');
  }
  const knowledgeBase = deps.knowledgeBase ?? new KnowledgeBase();
  // 生产路径使用真实 DeepSeek Provider(无密钥 → 抛错,不静默用 Stub 冒充真实 AI);
  // verify/eval 显式传入 StubProvider(带 (Stub) 标记,§123 不伪造 Provider PASS)。
  const provider = deps.provider ?? new DeepSeekProvider();
  const skill = deps.skill ?? loadCoreReadingSkill();

  // 1. Chart(唯一事实来源;服务器重建,不信任前端 chart)
  const chart = calculateBaziFortuneChart(req.input);
  // 2. KnowledgeContext(Stage 4 确定性检索)
  const context = buildKnowledgeContext(knowledgeBase, chart.chart);
  // 3. Plan(代码优先)
  const plan = buildInterpretationPlan(chart.chart, context, req.mode);
  // 4. Prompt
  const evidence = (chart.evidence ?? []).map((e) => ({ rule: e.rule, source: e.source }));
  const messages = [
    { role: 'system' as const, content: assemblePrompt({ skill, chart: chart.chart, evidence, context, plan, mode: req.mode, question: req.question, outputSchemaText: OUTPUT_SCHEMA_TEXT }) },
    { role: 'user' as const, content: '请生成该命盘的' + MODE_TITLES[req.mode] + '。只输出 JSON。' },
  ];

  // 5. Provider(失败/超时 → 抛错)
  const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 2200, timeoutMs: 60000 });

  // 6. Parse + Runtime Validate + Checks(一次 repair)
  let parsed = parseModelJson(result.text);
  let validation = validateInterpretation(parsed);
  let checks = validation.ok && parsed !== null
    ? runAllChecks(chart.chart, context, parsed as BaziInterpretation)
    : { issues: [] as CheckIssue[], coverage: 0 };
  let repairUsed = false;

  const REF_CODES = new Set(['INVALID_KNOWLEDGE_REF', 'INVALID_CHART_REF']);
  if (!validation.ok || checks.issues.some((i) => i.severity === 'error')) {
    repairUsed = true;
    const repairPrompt =
      '上次输出未通过校验(' +
      (validation.errors.length ? 'schema: ' + validation.errors.join('; ') : '') +
      (checks.issues.filter((i) => i.severity === 'error').map((i) => i.code + ':' + i.message).join('; ')) +
      ')。修复要求:1) chartRefs 只能使用 OUTPUT SCHEMA 列出的字段路径(如 fourPillars / fiveElements.distribution.wood / tenGods[0] / dayun.direction),不得发明其他路径;2) knowledgeRefs 只能引用 knowledge_entries 列出的 id;3) 删除任何涉及 三合/三会/六合/六冲/相刑/相害/相破/格局/喜用神/神煞/流年/流月/真太阳时 等未计算概念的内容(即便以否定或教学形式);4) 删除"一定会/命中注定/必然/必定/逃不过"等绝对化表述(即便在否定句中),改写为"从传统体系的解释框架看"的措辞。只输出 JSON。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repairPrompt }], { temperature: 0.2, maxTokens: 2200, timeoutMs: 60000 });
    parsed = parseModelJson(repairResult.text);
    validation = validateInterpretation(parsed);
    checks = validation.ok && parsed !== null
      ? runAllChecks(chart.chart, context, parsed as BaziInterpretation)
      : { issues: [] as CheckIssue[], coverage: 0 };
  }

  // 引用类错误(INVALID_KNOWLEDGE_REF/INVALID_CHART_REF):允许一次额外定向 repair(§117 有界重试)
  if (
    validation.ok &&
    checks.issues.length > 0 &&
    checks.issues.every((i) => REF_CODES.has(i.code))
  ) {
    const refRepair =
      '上次输出的引用无效:' +
      checks.issues.map((i) => i.code + ':' + i.message).join('; ') +
      '。修复要求:1) knowledgeRefs 只能引用 <knowledge_entries> 中明确列出的 id,逐字复制,不得猜测;2) chartRefs 只能使用 OUTPUT SCHEMA 列出的字段路径。只输出 JSON。';
    const refResult = await provider.complete([...messages, { role: 'user', content: refRepair }], { temperature: 0.1, maxTokens: 1600, timeoutMs: 60000 });
    parsed = parseModelJson(refResult.text);
    validation = validateInterpretation(parsed);
    checks = validation.ok && parsed !== null
      ? runAllChecks(chart.chart, context, parsed as BaziInterpretation)
      : { issues: [] as CheckIssue[], coverage: 0 };
    repairUsed = true;
  }

  if (!validation.ok || parsed === null) {
    throw new Error('解释生成未通过结构校验');
  }
  const errorIssues = checks.issues.filter((i) => i.severity === 'error');
  if (errorIssues.length > 0) {
    throw new Error('解释生成未通过一致性/引用/安全检查: ' + errorIssues.map((i) => i.code).join(', '));
  }

  const interpretation = parsed as BaziInterpretation;
  interpretation.version = INTERPRETATION_VERSION;
  interpretation.metadata = buildMeta(provider, result.model, result.latencyMs, checks);
  if (interpretation.mode !== req.mode) interpretation.mode = req.mode;
  if (!interpretation.warnings.includes('interpretation 为 AI 辅助解读,基于命盘与知识依据整理')) {
    interpretation.warnings.push('interpretation 为 AI 辅助解读,基于命盘与知识依据整理');
  }

  return {
    interpretation,
    citations: buildCitations(context),
    chart,
    context,
    plan,
    issues: checks.issues,
    repairUsed,
  };
}

function getDeepSeekApiKeyOrNull(): string {
  // 复用 provider 的读取逻辑(避免暴露 key)
  return process.env.DEEPSEEK_API_KEY ?? '';
}