/**
 * Bazi MethodRuntime(Stage 6-D,WP-G,§18)— 适配公共 Method Runtime contract
 * - 复用共享 lifecycle/repository/observer/error/rate-limit/provider/timeout/retry;
 * - 不把 dayMaster/tenGod/fourPillars 等 Bazi 字段塞入 platform core;
 * - 与 astrology 严格隔离(§13)。
 */
import type { MethodRuntime } from '../platform/method-registry.js';
import { registerMethodRuntime } from '../platform/method-registry.js';
import type { PlatformObserver } from '../platform/observability.js';
import type { PlatformReadingRecord } from '../platform/repository.js';
import { newChartId } from '../platform/repository.js';
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import { createBaziKnowledgeBase, retrieveBaziEvidence, retrieveBaziEvidenceByQuery } from './retrieval.js';
import { runBaziInterpretation, BAZI_SKILL_VERSION, BAZI_KNOWLEDGE_VERSION, BAZI_INTERPRETATION_VERSION } from './interpretation.js';
import { runBaziChat } from './chat.js';
import { checkBaziConsistency } from './consistency.js';
import { calculateBaziFortuneChart, extractBaziFeatures } from '@fate-platform/method-core';
import type { BaziChartData, BaziFeatureSet } from '@fate-platform/schemas';

function chartOf(reading: PlatformReadingRecord): BaziChartData {
  return (reading.chart as { chart: BaziChartData }).chart;
}

export function registerBaziRuntime(deps: { knowledgeBase?: KnowledgeBase } = {}): MethodRuntime {
  const kb = deps.knowledgeBase ?? createBaziKnowledgeBase();
  const runtime: MethodRuntime = {
    methodId: 'bazi',
    capabilities: { calculator: true, knowledge: true, interpretation: true, chat: true },
    async createChart(input) {
      const fc = calculateBaziFortuneChart(input);
      const features = extractBaziFeatures(fc.chart);
      return {
        chartId: newChartId('bazi'),
        chart: fc,
        features: features as unknown as Record<string, unknown>,
        warnings: [...(fc.warnings ?? [])],
        verification: {
          engine: 'lunar-javascript@1.7.7',
          schema: 'bazi-reading@0.1.0',
          verificationStatuses: { fourPillars: 'VERIFIED', fiveElements: 'VERIFIED', tenGods: 'VERIFIED', dayun: 'VERIFIED' },
        },
        engineVersion: 'bazi@0.1.0',
        schemaVersion: 'bazi-reading@0.1.0',
        skillVersion: BAZI_SKILL_VERSION,
        knowledgeVersion: BAZI_KNOWLEDGE_VERSION,
        promptVersion: BAZI_INTERPRETATION_VERSION,
      };
    },
    async interpret({ reading, question, mode, topic }) {
      const chart = chartOf(reading);
      const features = reading.features as unknown as BaziFeatureSet;
      const evidence = retrieveBaziEvidence(kb, chart, features);
      const out = await runBaziInterpretation({ chartId: reading.chartId, chart, features, question, mode: mode as never, topic: topic as never }, { knowledgeBase: kb });
      const interp = out.interpretation;
      const consistencyOk = !checkBaziConsistency(chart, features, interp).some((i) => i.severity === 'error');
      return {
        interpretation: interp,
        evidenceRefs: interp.sources.map((x) => x.ruleId),
        featureIds: [interp.summary.featureIds ?? [], ...interp.pillars.map((x) => x.featureIds ?? []), interp.dayMasterSection.featureIds ?? [], interp.elementsSection.featureIds ?? []].flat(),
        consistencyResult: consistencyOk,
        model: interp.metadata.model,
        provider: interp.metadata.provider,
        skillVersion: interp.metadata.skillVersion,
        knowledgeVersion: interp.metadata.knowledgeVersion,
        promptVersion: BAZI_INTERPRETATION_VERSION,
        usage: out.usage,
      };
    },
    async chat({ reading, question, topic }) {
      const chart = chartOf(reading);
      const features = reading.features as unknown as BaziFeatureSet;
      const sel = retrieveBaziEvidenceByQuery(kb, chart, features, { methodId: 'bazi', featureIds: [], query: question, limit: 6 });
      const out = await runBaziChat({
        chartId: reading.chartId,
        chart,
        features,
        question,
        conversation: reading.conversation.map((m) => ({ role: m.role, content: m.content })),
        selectedEvidence: sel.items,
        topic: topic as never,
      }, { knowledgeBase: kb });
      return { message: out.message, evidenceRefs: out.evidenceRefs, featureIds: sel.items.map((i) => i.featureRef), usage: out.usage };
    },
  };
  registerMethodRuntime(runtime);
  return runtime;
}
