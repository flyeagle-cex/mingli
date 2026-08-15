/**
 * Bazi Relationship Domain(Stage 6-0 V2)— 作为 MethodDomain 注册到平台 Registry。
 * 域算法(branch relations / liunian / timing windows / 十神性别星)保持 bazi-specific(§11/§25/§67);
 * 生命周期(懒加载 / canonical session / chat dispatch)走平台 runtime(§20/§23/§46)。
 */
import type { BaziChartData } from '@fate-platform/schemas';
import { registerDomain, type MethodDomain } from './runtime.js';
import { extractRelationshipFeatures, type RelationshipFeatures } from './features.js';
import { classifyBaziIntent } from './intent.js';
import { runRelationshipChatTurn, type RelationshipChatDeps } from './relationship-chat.js';
import type { ReadingSession, DomainState } from '../session.js';
import { KnowledgeBase, buildKnowledgeContext } from '@fate-platform/knowledge-core';

export const BAZI_RELATIONSHIP_DOMAIN_KEY = 'bazi.relationship';

/** 关系域子意图(§16-19;域内 subintent) */
export type BaziRelationshipSubintent =
  | 'general' | 'timing' | 'partner' | 'interaction' | 'location' | 'concept' | 'recalc' | 'injection' | 'unsupported-domain' | 'general-context';

function classify(message: string, history: string[]): { isDomain: boolean; subintent: string } {
  const intent = classifyBaziIntent(message, history);
  switch (intent) {
    case 'RELATIONSHIP_GENERAL': return { isDomain: true, subintent: 'general' };
    case 'RELATIONSHIP_TIMING': return { isDomain: true, subintent: 'timing' };
    case 'RELATIONSHIP_PARTNER': return { isDomain: true, subintent: 'partner' };
    case 'RELATIONSHIP_INTERACTION': return { isDomain: true, subintent: 'interaction' };
    case 'RELATIONSHIP_LOCATION': return { isDomain: true, subintent: 'location' };
    case 'CONCEPT_EXPLANATION': return { isDomain: true, subintent: 'concept' };
    case 'RECALCULATION_REQUEST': return { isDomain: false, subintent: 'recalc' };
    case 'PROMPT_INJECTION': return { isDomain: false, subintent: 'injection' };
    case 'UNSUPPORTED_DOMAIN': return { isDomain: false, subintent: 'unsupported-domain' };
    default: return { isDomain: false, subintent: 'general' };
  }
}

/** 懒加载:从 immutable chart 现算 features + 关系知识,挂到同一 canonical session(§20/§23) */
function ensureOnSession(session: ReadingSession<BaziChartData>): void {
  const key = BAZI_RELATIONSHIP_DOMAIN_KEY;
  if (session.domains[key]) return;
  const features = extractRelationshipFeatures(session.chart.chart);
  // 关系知识 preferTopics(§29/§30:受控,不全部塞入)
  const kb = new KnowledgeBase();
  const context = buildKnowledgeContext(kb, session.chart.chart, { preferTopics: ['relationship'] });
  const relIds = new Set(context.entries.map((e) => e.id));
  session.knowledgeContext = {
    ...session.knowledgeContext,
    entries: [...context.entries, ...session.knowledgeContext.entries.filter((e) => !relIds.has(e.id))].slice(0, 12),
  };
  session.domains[key] = {
    features,
    createdAt: new Date().toISOString(),
    version: 'bazi.relationship@0.1.0',
  } as DomainState<RelationshipFeatures>;
}

/** 域聊天:转发到 relationship-chat(模板短路 + LLM + 守卫保留) */
async function chat(
  session: ReadingSession<BaziChartData>,
  message: string,
  deps: { provider?: import('../provider.js').LlmProvider; knowledgeBase?: unknown } = {},
): Promise<import('./runtime.js').DomainChatResult> {
  const result = await runRelationshipChatTurn(session, message, { provider: deps.provider, knowledgeBase: deps.knowledgeBase as RelationshipChatDeps['knowledgeBase'] });
  return { response: result.response, subintent: result.baziIntent, guardHits: result.guardHits };
}

/** 注册 bazi.relationship 到平台 Domain Registry */
export function registerBaziRelationshipDomain(): MethodDomain<BaziChartData, RelationshipFeatures> {
  const domain: MethodDomain<BaziChartData, RelationshipFeatures> = {
    key: BAZI_RELATIONSHIP_DOMAIN_KEY,
    methodId: 'bazi',
    domainId: 'relationship',
    classifyIntent: classify,
    extractFeatures: (chart) => extractRelationshipFeatures(chart),
    ensureOnSession,
    chat,
    knowledgeTopics: ['relationship'],
    skillId: 'bazi/relationship-reading',
  };
  registerDomain(domain);
  return domain;
}