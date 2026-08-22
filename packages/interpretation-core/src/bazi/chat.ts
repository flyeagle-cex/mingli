/**
 * Bazi Follow-up Chat(Stage 6-D,§24)
 * - 同一 readingId + chart + features;不重新排盘;
 * - query-aware bazi evidence(selectedEvidence);
 * - 复用共享 provider / validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { BaziChartData, BaziFeatureSet, BaziEvidenceItem } from '@fate-platform/schemas';
import { DeepSeekProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { loadBaziSkill, BAZI_SKILL_VERSION, BAZI_KNOWLEDGE_VERSION } from './interpretation.js';
import { retrieveBaziEvidence } from './retrieval.js';
import { classifyDecisionIntent, DECISION_BOUNDARY_POLICY } from '../decision-boundary.js';
import { isTimingQuestion, timingBoundaryMessage, TOPIC_LABEL_ZH, type TopicId } from '../topic-router.js';
import { resolveTopic } from '../topic-prompt.js';
import { buildBaziFactContract, factContractBlock } from '../fact-contract.js';

export interface BaziChatTurn {
  chartId: string;
  chart: BaziChartData;
  features: BaziFeatureSet;
  question: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string }>;
  /** query-aware 选中的证据(默认不注入全量 bundle) */
  selectedEvidence?: BaziEvidenceItem[];
  /** Stage 6-K:当前专题上下文(§67/§75) */
  topic?: TopicId | string;
}

export interface BaziChatResponse {
  message: string;
  evidenceRefs: string[];
  warnings: string[];
  metadata: { model: string; provider: string; skillVersion: string; knowledgeVersion: string; latencyMs: number };
  /** Stage 8-C 计量:累计 provider 真实用量(边界短路时缺省) */
  usage?: ProviderUsage;
}

export async function runBaziChat(
  input: BaziChatTurn,
  deps: { provider?: LlmProvider; knowledgeBase?: KnowledgeBase } = {},
): Promise<BaziChatResponse> {
  // Stage 6-K,§61/§63:决策边界短路(现实决策不调 LLM)
  const boundary = classifyDecisionIntent(input.question);
  if (boundary.bounded) {
    return {
      message: boundary.message ?? '',
      evidenceRefs: [],
      warnings: ['decision_boundary:' + (boundary.category ?? 'unknown')],
      metadata: { model: 'none', provider: 'decision-boundary', skillVersion: BAZI_SKILL_VERSION, knowledgeVersion: BAZI_KNOWLEDGE_VERSION, latencyMs: 0 },
    };
  }
  // Stage 6-K,§10/§76:timing 能力边界(timing 未实现 → 确定性回复)
  if (isTimingQuestion(input.question)) {
    return {
      message: timingBoundaryMessage(input.question),
      evidenceRefs: [],
      warnings: ['capability_boundary:timing'],
      metadata: { model: 'none', provider: 'capability-boundary', skillVersion: BAZI_SKILL_VERSION, knowledgeVersion: BAZI_KNOWLEDGE_VERSION, latencyMs: 0 },
    };
  }
  const topic = resolveTopic(input.topic, input.question);
  const provider = deps.provider ?? new DeepSeekProvider();
  loadBaziSkill();
  const evidence: BaziEvidenceItem[] = input.selectedEvidence ?? retrieveBaziEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.chart, input.features).items;
  const chartFacts = '年柱' + input.chart.fourPillars.year.stem + input.chart.fourPillars.year.branch + '; 月柱' + input.chart.fourPillars.month.stem + input.chart.fourPillars.month.branch + '; 日柱' + input.chart.fourPillars.day.stem + input.chart.fourPillars.day.branch + '; 时柱' + input.chart.fourPillars.hour.stem + input.chart.fourPillars.hour.branch;
  const conv = input.conversation.slice(-4).map((m) => m.role + ': ' + m.content.slice(0, 200)).join(String.fromCharCode(10));
  const evidenceTxt = evidence.map((e) => e.ruleId + ':' + e.content).join(' | ');
  const parts: string[] = [];
  parts.push('== SYSTEM POLICY ==');
  parts.push('你是八字文化解读助手,基于当前 chartId 的同一份 Chart(immutable)回答追问。绝不重新排盘;绝不修改四柱/日主;绝不猜时辰;绝不注入 astrology 证据。');
  parts.push('使用非决定论措辞;不预测具体现实事件;不构成专业建议。');
  parts.push(DECISION_BOUNDARY_POLICY);
  parts.push('当前专题上下文: ' + TOPIC_LABEL_ZH[topic] + '(' + topic + ');回答保持在该主题框架内。');
  parts.push(factContractBlock(buildBaziFactContract(input.features)));
  parts.push('chartId=' + input.chartId);
  parts.push('chart_facts: ' + chartFacts);
  parts.push('features: 日主=' + input.features.dayMaster.stem + '(' + input.features.dayMaster.element + ') 月支=' + input.features.monthBranch + '(' + input.features.season + ')');
  parts.push('evidence(规则依据,仅 bazi.*): ' + evidenceTxt);
  parts.push('最近对话: ' + conv);
  parts.push('只输出 JSON:{ message:string, evidenceRefs:string[], followUpSuggestions:string[] }');
  parts.push('evidenceRefs 只能从上述 evidence ruleId 复制;没有则空数组。');
  const messages = [
    { role: 'system' as const, content: parts.join(String.fromCharCode(10)) },
    { role: 'user' as const, content: input.question },
  ];
  const started = Date.now();
    let usage: ProviderUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 900, timeoutMs: 60000 });
  usage = addProviderUsage(usage, result.rawUsage);
  let parsed = parseModelJson(result.text);
  const ok = (p: unknown) => {
    if (!p || typeof p !== 'object') return false;
    const o = p as Record<string, unknown>;
    return typeof o.message === 'string' && o.message.length > 0;
  };
  if (!ok(parsed)) {
    const repair = '上次输出未通过校验。修复:只输出 JSON;不得与 chart_facts 冲突;不得重新排盘;不得注入 astrology 证据;十神只能照抄 features;不得输出格局/喜用神/身强身弱。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 900, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
  }
  if (!ok(parsed)) throw new Error('Bazi chat 校验失败');
  const out = parsed as { message: string; evidenceRefs: string[] };
  return {
    message: out.message,
    evidenceRefs: (out.evidenceRefs ?? []).slice(0, 5),
    warnings: [],
    metadata: {
      model: result.model, provider: provider.name,
      skillVersion: BAZI_SKILL_VERSION, knowledgeVersion: BAZI_KNOWLEDGE_VERSION,
      latencyMs: Date.now() - started,
    },
    usage,
  };
}
