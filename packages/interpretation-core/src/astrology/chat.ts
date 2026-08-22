/**
 * Astrology Follow-up Chat(Stage 6-B,§32)
 */
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import type { AstrologyChartData, AstrologyFeatureSet } from '@fate-platform/schemas';
import { DeepSeekProvider, addProviderUsage, type LlmProvider, type ProviderUsage } from '../provider.js';
import { parseModelJson } from '../validate.js';
import { loadAstrologySkill, ASTROLOGY_SKILL_VERSION, ASTROLOGY_KNOWLEDGE_VERSION } from './interpretation.js';
import { retrieveAstrologyEvidence } from './retrieval.js';

export interface AstrologyChatTurn {
  chartId: string;
  chart: AstrologyChartData;
  features: AstrologyFeatureSet;
  question: string;
  conversation: Array<{ role: 'user' | 'assistant'; content: string }>;
  /** WP-C:query-aware 选中的证据(默认不注入全量 bundle) */
  selectedEvidence?: import('@fate-platform/schemas').AstrologyEvidenceItem[];
}

export interface AstrologyChatResponse {
  message: string;
  evidenceRefs: string[];
  warnings: string[];
  metadata: { model: string; provider: string; skillVersion: string; knowledgeVersion: string; latencyMs: number };
  /** Stage 8-C 计量:累计 provider 真实用量(边界短路时缺省) */
  usage?: ProviderUsage;
}

const ASC_ZH: Record<string, string> = { aries: '白羊座', taurus: '金牛座', gemini: '双子座', cancer: '巨蟹座', leo: '狮子座', virgo: '处女座', libra: '天秤座', scorpio: '天蝎座', sagittarius: '射手座', capricorn: '摩羯座', aquarius: '水瓶座', pisces: '双鱼座' };

export async function runAstrologyChat(
  input: AstrologyChatTurn,
  deps: { provider?: LlmProvider; knowledgeBase?: KnowledgeBase } = {},
): Promise<AstrologyChatResponse> {
  const provider = deps.provider ?? new DeepSeekProvider();
  loadAstrologySkill();
  const evidence: import('@fate-platform/schemas').AstrologyEvidenceItem[] = input.selectedEvidence ?? retrieveAstrologyEvidence(deps.knowledgeBase ?? ({} as KnowledgeBase), input.chart, input.features).items;
  const chartFacts = input.chart.planets.map((p) => p.body + '=' + p.sign + ' ' + p.degreeWithinSign.toFixed(1) + ' h' + p.house).join('; ');
  const conv = input.conversation.slice(-4).map((m) => m.role + ': ' + m.content.slice(0, 200)).join(String.fromCharCode(10));
  const evidenceTxt = evidence.map((e) => e.ruleId + ':' + e.content).join(' | ');
  const parts: string[] = [];
  parts.push('== SYSTEM POLICY ==');
  parts.push('你是占星文化解读助手,基于当前 chartId 的同一份 Chart(immutable)回答追问。绝不重新排盘;绝不修改 Chart facts;只解释。');
  parts.push('使用非决定论措辞;不预测具体现实事件;不构成专业建议。');
  parts.push('chartId=' + input.chartId);
  parts.push('chart_facts: ' + chartFacts);
  parts.push('features: sun=' + input.features.sunSign + ' moon=' + input.features.moonSign + ' asc=' + input.features.ascSign);
  parts.push('evidence(规则依据): ' + evidenceTxt);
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
    return typeof o.message === 'string' && o.message.length > 0 && chatGuard(p, input).length === 0;
  };
  if (!ok(parsed)) {
    const guard = chatGuard(parsed, input);
    const repair = '上次输出未通过校验(' + (guard.join(',') || 'INVALID') + ')。修复:只输出 JSON;不得与 chart_facts 冲突;不得重新排盘。';
    const repairResult = await provider.complete([...messages, { role: 'user', content: repair }], { temperature: 0.2, maxTokens: 900, timeoutMs: 60000 });
  usage = addProviderUsage(usage, repairResult.rawUsage);
    parsed = parseModelJson(repairResult.text);
  }
  if (!ok(parsed)) throw new Error('Astrology chat 校验失败');
  const out = parsed as { message: string; evidenceRefs: string[] };
  return {
    message: out.message,
    evidenceRefs: (out.evidenceRefs ?? []).slice(0, 5),
    warnings: [],
    metadata: {
      model: result.model, provider: provider.name,
      skillVersion: ASTROLOGY_SKILL_VERSION, knowledgeVersion: ASTROLOGY_KNOWLEDGE_VERSION,
      latencyMs: Date.now() - started,
    },
    usage,
  };
}

function chatGuard(parsed: unknown, input: AstrologyChatTurn): string[] {
  const hits: string[] = [];
  if (!parsed || typeof parsed !== 'object') return ['INVALID_JSON'];
  const o = parsed as Record<string, unknown>;
  const text = typeof o.message === 'string' ? o.message : '';
  const m = text.match(/上升(?:(?:在|落于|位于|为))?[\u4e00-\u9fff]{3}座/);
  if (m) {
    const signMatch = m[0].match(/[\u4e00-\u9fff]{3}座/);
    if (signMatch && signMatch[0] !== (ASC_ZH[input.features.ascSign] ?? '')) hits.push('ASC_CONFLICT');
  }
  for (const t of ['一定', '必定', '命中注定', '必然', '逃不过']) { if (text.includes(t)) { hits.push('FATAL_TERM:' + t); break; } }
  return hits;
}