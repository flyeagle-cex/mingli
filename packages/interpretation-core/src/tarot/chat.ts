/**
 * Tarot Follow-up Chat(Stage 6-F,§37)
 * - 同一 readingId + drawId + cards + orientation + spread;绝不重新抽牌;
 * - query-aware tarot evidence;复用共享 provider / validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { TarotDrawState, TarotFeatureSet, TarotEvidenceItem } from '@fate-platform/schemas';
import { getTarotCard } from '@fate-platform/method-core';
import { DeepSeekProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { loadTarotSkill, TAROT_SKILL_VERSION, TAROT_KNOWLEDGE_VERSION } from './interpretation.js';
import { retrieveTarotEvidence } from './retrieval.js';

export interface TarotChatTurn {
  chartId: string;
  draw: TarotDrawState;
  features: TarotFeatureSet;
  question: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string }>;
  selectedEvidence?: TarotEvidenceItem[];
}

export interface TarotChatResponse {
  message: string;
  evidenceRefs: string[];
  warnings: string[];
  metadata: { model: string; provider: string; skillVersion: string; knowledgeVersion: string; latencyMs: number };
  /** Stage 8-C 计量:累计 provider 真实用量(边界短路时缺省) */
  usage?: ProviderUsage;
}

export async function runTarotChat(
  input: TarotChatTurn,
  deps: { provider?: LlmProvider; knowledgeBase?: KnowledgeBase } = {},
): Promise<TarotChatResponse> {
  const provider = deps.provider ?? new DeepSeekProvider();
  loadTarotSkill();
  const evidence: TarotEvidenceItem[] = input.selectedEvidence ?? retrieveTarotEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.draw, input.features).items;
  const drawFacts = input.draw.cards.map((c) => { const card = getTarotCard(c.cardId); return c.positionId + '=' + (card ? card.canonicalName : c.cardId) + '(' + c.orientation + ')'; }).join('; ');
  const conv = input.conversation.slice(-4).map((m) => m.role + ': ' + m.content.slice(0, 200)).join(String.fromCharCode(10));
  const evidenceTxt = evidence.map((e) => e.ruleId + ':' + e.content).join(' | ');
  const parts: string[] = [];
  parts.push('== SYSTEM POLICY ==');
  parts.push('你是塔罗文化解读助手,基于当前 drawId 的同一份抽牌(immutable)回答追问。绝不重新抽牌;绝不修改牌面/正逆位/位置/drawId;绝不注入 astrology/bazi/liuren 证据。');
  parts.push('使用非决定论措辞;不预测具体现实事件;不构成专业建议。');
  parts.push('drawId=' + input.draw.drawId);
  parts.push('draw_facts: ' + drawFacts);
  parts.push('evidence(规则依据,仅 tarot.*): ' + evidenceTxt);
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
    const repair = '上次输出未通过校验。修复:只输出 JSON;不得重新抽牌;不得修改牌面/正逆位/位置;不得注入其他方法证据。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 900, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
  }
  if (!ok(parsed)) throw new Error('Tarot chat 校验失败');
  const out = parsed as { message: string; evidenceRefs: string[] };
  return {
    message: out.message,
    evidenceRefs: (out.evidenceRefs ?? []).slice(0, 5),
    warnings: [],
    metadata: {
      model: result.model, provider: provider.name,
      skillVersion: TAROT_SKILL_VERSION, knowledgeVersion: TAROT_KNOWLEDGE_VERSION,
      latencyMs: Date.now() - started,
    },
    usage,
  };
}