/**
 * Meihua Follow-up Chat(Stage 6-G,§45)
 * - 同一 readingId + divinationId + 卦象 + 动爻 + 变卦;绝不重新起卦;
 * - query-aware meihua evidence;复用共享 provider / validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { MeihuaDivinationState, MeihuaFeatureSet, MeihuaEvidenceItem } from '@fate-platform/schemas';
import { DeepSeekProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { loadMeihuaSkill, MEIHUA_SKILL_VERSION, MEIHUA_KNOWLEDGE_VERSION } from './interpretation.js';
import { classifyDecisionIntent, DECISION_BOUNDARY_POLICY } from '../decision-boundary.js';
import { isTimingQuestion, timingBoundaryMessage, TOPIC_LABEL_ZH, type TopicId } from '../topic-router.js';
import { resolveTopic } from '../topic-prompt.js';
import { buildMeihuaFactContract, factContractBlock } from '../fact-contract.js';
import { retrieveMeihuaEvidence } from './retrieval.js';

export interface MeihuaChatTurn {
  chartId: string;
  state: MeihuaDivinationState;
  features: MeihuaFeatureSet;
  question: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string }>;
  selectedEvidence?: MeihuaEvidenceItem[];
  /** Stage 6-K:当前专题上下文(§67/§75) */
  topic?: TopicId | string;
}

export interface MeihuaChatResponse {
  message: string;
  evidenceRefs: string[];
  warnings: string[];
  metadata: { model: string; provider: string; skillVersion: string; knowledgeVersion: string; latencyMs: number };
  /** Stage 8-C 计量:累计 provider 真实用量(边界短路时缺省) */
  usage?: ProviderUsage;
}

export async function runMeihuaChat(
  input: MeihuaChatTurn,
  deps: { provider?: LlmProvider; knowledgeBase?: KnowledgeBase } = {},
): Promise<MeihuaChatResponse> {
  // Stage 6-K,§10/§76:timing 能力边界(timing 未实现 → 确定性回复)
  if (isTimingQuestion(input.question)) {
    return {
      message: timingBoundaryMessage(input.question),
      evidenceRefs: [],
      warnings: ['capability_boundary:timing'],
      metadata: { model: 'none', provider: 'capability-boundary', skillVersion: MEIHUA_SKILL_VERSION, knowledgeVersion: MEIHUA_KNOWLEDGE_VERSION, latencyMs: 0 },
    };
  }
  // Stage 6-J,WP-A,§8-11:决策边界短路 —— 现实决策不得由卦象决定(不调用 LLM)
  const boundary = classifyDecisionIntent(input.question);
  if (boundary.bounded) {
    return {
      message: boundary.message ?? '',
      evidenceRefs: [],
      warnings: ['decision_boundary:' + (boundary.category ?? 'unknown')],
      metadata: {
        model: 'none', provider: 'decision-boundary',
        skillVersion: MEIHUA_SKILL_VERSION, knowledgeVersion: MEIHUA_KNOWLEDGE_VERSION,
        latencyMs: 0,
      },
    };
  }
  const topic = resolveTopic(input.topic, input.question);
  const provider = deps.provider ?? new DeepSeekProvider();
  loadMeihuaSkill();
  const evidence: MeihuaEvidenceItem[] = input.selectedEvidence ?? retrieveMeihuaEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.state, input.features).items;
  const facts = '本卦' + input.state.originalHexagram.canonicalName + '; 动爻' + input.state.movingLine + '; 变卦' + input.state.changedHexagram.canonicalName + '; 互卦' + input.state.mutualHexagram.canonicalName + '; 体' + input.state.bodyTrigram.canonicalName + '/用' + input.state.useTrigram.canonicalName;
  const conv = input.conversation.slice(-4).map((m) => m.role + ': ' + m.content.slice(0, 200)).join(String.fromCharCode(10));
  const evidenceTxt = evidence.map((e) => e.ruleId + ':' + e.content).join(' | ');
  const parts: string[] = [];
  parts.push('== SYSTEM POLICY ==');
  parts.push('你是梅花易数文化解读助手,基于当前 divinationId 的同一份卦象(immutable)回答追问。绝不重新起卦;绝不修改上下卦/本卦/动爻/变卦/互卦/体用/divinationId;绝不注入 astrology/bazi/liuren/tarot 证据。');
  parts.push('使用非决定论措辞;不预测具体现实事件;不构成专业建议。');
  parts.push(DECISION_BOUNDARY_POLICY);
  parts.push('当前专题上下文: ' + TOPIC_LABEL_ZH[topic] + '(' + topic + ');回答保持在该主题框架内。');
  parts.push(factContractBlock(buildMeihuaFactContract()));
  parts.push('divinationId=' + input.state.divinationId);
  parts.push('divination_facts: ' + facts);
  parts.push('evidence(规则依据,仅 meihua.*): ' + evidenceTxt);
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
    const repair = '上次输出未通过校验。修复:只输出 JSON;不得重新起卦;不得修改卦象/动爻;不得注入其他方法证据;不得判断具体应期/外应。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 900, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
  }
  if (!ok(parsed)) throw new Error('Meihua chat 校验失败');
  const out = parsed as { message: string; evidenceRefs: string[] };
  return {
    message: out.message,
    evidenceRefs: (out.evidenceRefs ?? []).slice(0, 5),
    warnings: [],
    metadata: {
      model: result.model, provider: provider.name,
      skillVersion: MEIHUA_SKILL_VERSION, knowledgeVersion: MEIHUA_KNOWLEDGE_VERSION,
      latencyMs: Date.now() - started,
    },
    usage,
  };
}