/**
 * Bazi Follow-up Chat(Stage 6-D,§24)
 * - 同一 readingId + chart + features;不重新排盘;
 * - query-aware bazi evidence(selectedEvidence);
 * - 复用共享 provider / validate。
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { BaziChartData, BaziFeatureSet, BaziEvidenceItem } from '@fate-platform/schemas';
import { DeepSeekProvider, type LlmProvider } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { loadBaziSkill, BAZI_SKILL_VERSION, BAZI_KNOWLEDGE_VERSION } from './interpretation.js';
import { retrieveBaziEvidence } from './retrieval.js';

export interface BaziChatTurn {
  chartId: string;
  chart: BaziChartData;
  features: BaziFeatureSet;
  question: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string }>;
  /** query-aware 选中的证据(默认不注入全量 bundle) */
  selectedEvidence?: BaziEvidenceItem[];
}

export interface BaziChatResponse {
  message: string;
  evidenceRefs: string[];
  warnings: string[];
  metadata: { model: string; provider: string; skillVersion: string; knowledgeVersion: string; latencyMs: number };
}

export async function runBaziChat(
  input: BaziChatTurn,
  deps: { provider?: LlmProvider; knowledgeBase?: KnowledgeBase } = {},
): Promise<BaziChatResponse> {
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
  const result = await provider.complete(messages, { temperature: 0.4, maxTokens: 900, timeoutMs: 60000 });
  let parsed = parseModelJson(result.text);
  const ok = (p: unknown) => {
    if (!p || typeof p !== 'object') return false;
    const o = p as Record<string, unknown>;
    return typeof o.message === 'string' && o.message.length > 0;
  };
  if (!ok(parsed)) {
    const repair = '上次输出未通过校验。修复:只输出 JSON;不得与 chart_facts 冲突;不得重新排盘;不得注入 astrology 证据。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 900, timeoutMs: 60000 });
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
  };
}
