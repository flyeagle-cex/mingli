/**
 * Liuren MethodRuntime(Stage 6-E,§25)— 适配公共 Method Runtime contract
 * - 复用共享 lifecycle/repository/observer/error/rate-limit/provider/timeout/retry;
 * - 不把 liuren 字段塞入 platform core;
 * - 与 astrology/bazi 严格隔离(§17)。
 */
import type { MethodRuntime } from '../platform/method-registry.js';
import { registerMethodRuntime } from '../platform/method-registry.js';
import type { PlatformReadingRecord } from '../platform/repository.js';
import { newChartId } from '../platform/repository.js';
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import { createLiurenKnowledgeBase, retrieveLiurenEvidence, retrieveLiurenEvidenceByQuery } from './retrieval.js';
import { runLiurenInterpretation, LIUREN_SKILL_VERSION, LIUREN_KNOWLEDGE_VERSION, LIUREN_INTERPRETATION_VERSION } from './interpretation.js';
import { runLiurenChat } from './chat.js';
import { checkLiurenConsistency } from './consistency.js';
import { calculateLiurenFortuneChart, extractLiurenFeatures } from '@fate-platform/method-core';
import type { LiurenChartData, LiurenFeatureSet } from '@fate-platform/schemas';

function chartOf(reading: PlatformReadingRecord): LiurenChartData {
  return (reading.chart as { chart: LiurenChartData }).chart;
}

export function registerLiurenRuntime(deps: { knowledgeBase?: KnowledgeBase } = {}): MethodRuntime {
  const kb = deps.knowledgeBase ?? createLiurenKnowledgeBase();
  const runtime: MethodRuntime = {
    methodId: 'liuren',
    capabilities: { calculator: true, knowledge: true, interpretation: true, chat: true },
    async createChart(input) {
      const fc = calculateLiurenFortuneChart(input);
      const features = extractLiurenFeatures(fc.chart);
      return {
        chartId: newChartId('liuren'),
        chart: fc,
        features: features as unknown as Record<string, unknown>,
        warnings: [...(fc.warnings ?? [])],
        verification: {
          engine: 'liuren@0.1.0',
          schema: 'liuren-reading@0.1.0',
          verificationStatuses: { dayGanzhi: 'VERIFIED', monthGeneral: 'VERIFIED_DERIVED', plates: 'VERIFIED_DERIVED', fourLessons: 'VERIFIED_DERIVED', transmissions: 'IMPLEMENTED', nobleman: 'IMPLEMENTED' },
        },
        engineVersion: 'liuren@0.1.0',
        schemaVersion: 'liuren-reading@0.1.0',
        skillVersion: LIUREN_SKILL_VERSION,
        knowledgeVersion: LIUREN_KNOWLEDGE_VERSION,
        promptVersion: LIUREN_INTERPRETATION_VERSION,
      };
    },
    async interpret({ reading, question, mode, topic }) {
      const chart = chartOf(reading);
      const features = reading.features as unknown as LiurenFeatureSet;
      const evidence = retrieveLiurenEvidence(kb, chart, features);
      const out = await runLiurenInterpretation({ chartId: reading.chartId, chart, features, question, mode: mode as never, topic: topic as never }, { knowledgeBase: kb });
      const interp = out.interpretation;
      const consistencyOk = !checkLiurenConsistency(chart, features, interp).some((i) => i.severity === 'error');
      return {
        interpretation: interp,
        evidenceRefs: interp.sources.map((x) => x.ruleId),
        featureIds: [interp.summary.featureIds ?? [], interp.transmissionsSection.featureIds ?? [], ...interp.structure.map((x) => x.featureIds ?? [])].flat(),
        consistencyResult: consistencyOk,
        model: interp.metadata.model,
        provider: interp.metadata.provider,
        skillVersion: interp.metadata.skillVersion,
        knowledgeVersion: interp.metadata.knowledgeVersion,
        promptVersion: LIUREN_INTERPRETATION_VERSION,
        usage: out.usage,
      };
    },
    async chat({ reading, question, topic }) {
      const chart = chartOf(reading);
      const features = reading.features as unknown as LiurenFeatureSet;
      const sel = retrieveLiurenEvidenceByQuery(kb, chart, features, { methodId: 'liuren', featureIds: [], query: question, limit: 6 });
      const out = await runLiurenChat({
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