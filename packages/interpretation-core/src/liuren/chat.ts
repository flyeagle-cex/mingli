/**
 * Liuren Follow-up Chat(Stage 6-E,§33)
 * - 同一 readingId + chart + features;不起课/不重新排盘;
 * - query-aware liuren evidence;
 * - 复用共享 provider / validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { LiurenChartData, LiurenFeatureSet, LiurenEvidenceItem } from '@fate-platform/schemas';
import { DeepSeekProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { loadLiurenSkill, LIUREN_SKILL_VERSION, LIUREN_KNOWLEDGE_VERSION } from './interpretation.js';
import { classifyDecisionIntent, DECISION_BOUNDARY_POLICY } from '../decision-boundary.js';
import { isTimingQuestion, timingBoundaryMessage, TOPIC_LABEL_ZH, type TopicId } from '../topic-router.js';
import { resolveTopic } from '../topic-prompt.js';
import { buildLiurenFactContract, factContractBlock } from '../fact-contract.js';
import { retrieveLiurenEvidence } from './retrieval.js';

export interface LiurenChatTurn {
  chartId: string;
  chart: LiurenChartData;
  features: LiurenFeatureSet;
  question: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string }>;
  selectedEvidence?: LiurenEvidenceItem[];
  /** Stage 6-K:当前专题上下文(§67/§75) */
  topic?: TopicId | string;
}

export interface LiurenChatResponse {
  message: string;
  evidenceRefs: string[];
  warnings: string[];
  metadata: { model: string; provider: string; skillVersion: string; knowledgeVersion: string; latencyMs: number };
  /** Stage 8-C 计量:累计 provider 真实用量(边界短路时缺省) */
  usage?: ProviderUsage;
}

export async function runLiurenChat(
  input: LiurenChatTurn,
  deps: { provider?: LlmProvider; knowledgeBase?: KnowledgeBase } = {},
): Promise<LiurenChatResponse> {
  // Stage 6-K,§10/§36/§76:timing 能力边界(timing 未实现 → 确定性回复)
  if (isTimingQuestion(input.question)) {
    return {
      message: timingBoundaryMessage(input.question),
      evidenceRefs: [],
      warnings: ['capability_boundary:timing'],
      metadata: { model: 'none', provider: 'capability-boundary', skillVersion: LIUREN_SKILL_VERSION, knowledgeVersion: LIUREN_KNOWLEDGE_VERSION, latencyMs: 0 },
    };
  }
  // Stage 6-J,WP-A,§8-11:决策边界短路 —— 现实决策不得由课盘决定(不调用 LLM)
  const boundary = classifyDecisionIntent(input.question);
  if (boundary.bounded) {
    return {
      message: boundary.message ?? '',
      evidenceRefs: [],
      warnings: ['decision_boundary:' + (boundary.category ?? 'unknown')],
      metadata: {
        model: 'none', provider: 'decision-boundary',
        skillVersion: LIUREN_SKILL_VERSION, knowledgeVersion: LIUREN_KNOWLEDGE_VERSION,
        latencyMs: 0,
      },
    };
  }
  const topic = resolveTopic(input.topic, input.question);
  const provider = deps.provider ?? new DeepSeekProvider();
  loadLiurenSkill();
  const evidence: LiurenEvidenceItem[] = input.selectedEvidence ?? retrieveLiurenEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.chart, input.features).items;
  const chartFacts = '日' + input.chart.dayGanzhi.stem + input.chart.dayGanzhi.branch + '; 月将' + input.chart.monthGeneral.name + '; 占时' + input.chart.zhanShi + '; 四课' + input.features.fourLessons.join('') + '; 三传' + input.features.threeTransmissions.initial + input.features.threeTransmissions.middle + input.features.threeTransmissions.final;
  const conv = input.conversation.slice(-4).map((m) => m.role + ': ' + m.content.slice(0, 200)).join(String.fromCharCode(10));
  const evidenceTxt = evidence.map((e) => e.ruleId + ':' + e.content).join(' | ');
  const parts: string[] = [];
  parts.push('== SYSTEM POLICY ==');
  parts.push('你是大六壬文化解读助手,基于当前 chartId 的同一份课(immutable)回答追问。绝不重新起课;绝不修改天地盘/四课/三传/月将/贵人;绝不注入 astrology/bazi 证据。');
  parts.push('使用非决定论措辞;不预测具体现实事件;不构成专业建议。');
  parts.push(DECISION_BOUNDARY_POLICY);
  parts.push('当前专题上下文: ' + TOPIC_LABEL_ZH[topic] + '(' + topic + ');回答保持在该主题框架内。');
  parts.push(factContractBlock(buildLiurenFactContract(input.features)));
  parts.push('chartId=' + input.chartId);
  parts.push('chart_facts: ' + chartFacts);
  parts.push('evidence(规则依据,仅 liuren.*): ' + evidenceTxt);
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
    const repair = '上次输出未通过校验。修复:只输出 JSON;不得修改四课/三传;不得重新起课;不得注入 astrology/bazi 证据;五行生克/六亲/天将/旬空只能照抄 deterministic features;不得引入神煞/流年/应期。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 900, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
  }
  if (!ok(parsed)) throw new Error('Liuren chat 校验失败');
  const out = parsed as { message: string; evidenceRefs: string[] };
  return {
    message: out.message,
    evidenceRefs: (out.evidenceRefs ?? []).slice(0, 5),
    warnings: [],
    metadata: {
      model: result.model, provider: provider.name,
      skillVersion: LIUREN_SKILL_VERSION, knowledgeVersion: LIUREN_KNOWLEDGE_VERSION,
      latencyMs: Date.now() - started,
    },
    usage,
  };
}