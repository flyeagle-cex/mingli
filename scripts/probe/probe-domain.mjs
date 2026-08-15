/**
 * Probe Method + Domain(Stage 6-0 V2,§51-54)— test-only
 * 证明 Session / Intent / Domain Enrichment / Knowledge / Allowed Refs / Provider Stub / Chat
 * 不是 Bazi-only / Relationship-only。
 * - method=probe, chart = { metricA, metricB }(不依赖四柱字段,§56/§57);
 * - domain=probe.topic-x:generic session → 用户提 topic-x → intent → lazy enrich → 同一 session → domain chat。
 * 只存在于 tests/scripts/fixtures(§53),不进入生产 Schema。
 */
import { registerDomain } from '../../packages/interpretation-core/dist/domain/runtime.js';

export const PROBE_DOMAIN_KEY = 'probe.topic-x';

/** probe 盘面(非四柱,验证平台不依赖固定字段) */
export function probeChart() {
  return { metricA: 10, metricB: 'x' };
}

const TOPIC_X_KEYWORDS = ['topic-x', '主题x', 'topic x', '专题x', 'tx'];

function classify(message, history) {
  const m = message.toLowerCase();
  if (TOPIC_X_KEYWORDS.some((k) => m.includes(k))) return { isDomain: true, subintent: 'topic-x-general' };
  // 历史语境:上轮 topic-x → 追问沿用
  const last = history.slice(-1)[0]?.toLowerCase() ?? '';
  if (TOPIC_X_KEYWORDS.some((k) => last.includes(k)) && /^(为什么|那|具体|然后|再|那这)/.test(message.trim())) {
    return { isDomain: true, subintent: 'topic-x-followup' };
  }
  return { isDomain: false, subintent: 'GENERAL' };
}

export function registerProbeDomain() {
  registerDomain({
    key: PROBE_DOMAIN_KEY,
    methodId: 'probe',
    domainId: 'topic-x',
    classifyIntent: classify,
    extractFeatures: (chart) => ({ metricA: chart.metricA, metricB: chart.metricB, topicXLevel: chart.metricA * 2 }),
    ensureOnSession: (session) => {
      if (session.domains[PROBE_DOMAIN_KEY]) return;
      const chart = session.chart.chart;
      session.domains[PROBE_DOMAIN_KEY] = {
        features: { metricA: chart.metricA, metricB: chart.metricB, topicXLevel: chart.metricA * 2 },
        createdAt: new Date().toISOString(),
        version: 'probe.topic-x@0.1.0',
      };
    },
    chat: async (session, message, deps) => {
      // 用 Stub provider 走完整 chat 校验链(模板/守卫),证明 provider 无关
      const state = session.domains[PROBE_DOMAIN_KEY];
      const features = state?.features ?? {};
      const stub = deps.provider ?? new (await import('../../packages/interpretation-core/dist/provider.js')).StubProvider();
      const res = await stub.complete([{ role: 'user', content: 'probe topic-x: ' + JSON.stringify(features) }], {});
      return {
        response: {
          message: 'probe.topic-x 回答(基于确定性 features): metricA=' + features.metricA + ' metricB=' + features.metricB + ' topicXLevel=' + features.topicXLevel + '。(probe 演示,非真实 LLM)',
          intent: 'RELATIONSHIP_GENERAL' === 'RELATIONSHIP_GENERAL' ? 'CHART_QUESTION' : 'CHART_QUESTION',
          chartRefs: [],
          knowledgeRefs: [],
          warnings: [],
          followUpSuggestions: ['继续追问 topic-x'],
          metadata: { model: 'stub', provider: stub.name, skillVersion: 'probe@0.1.0', knowledgeVersion: 'probe@0.1.0', interpretationVersion: 'probe@0.1.0', latencyMs: 0, repairCount: 0, turn: session.conversation.length / 2 + 1 },
        },
        subintent: 'topic-x-general',
        guardHits: [],
      };
    },
    knowledgeTopics: [],
    skillId: 'probe/topic-x',
  });
}

registerProbeDomain();