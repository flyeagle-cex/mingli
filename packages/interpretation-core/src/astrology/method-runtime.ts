/**
 * Astrology MethodRuntime(Stage 6-C,WP-B)— 适配公共 Method Runtime contract
 */
import type { MethodRuntime } from '../platform/method-registry.js';
import { registerMethodRuntime } from '../platform/method-registry.js';
import type { PlatformObserver } from '../platform/observability.js';
import type { PlatformReadingRecord } from '../platform/repository.js';
import { newChartId } from '../platform/repository.js';
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import { createAstrologyKnowledgeBase, retrieveAstrologyEvidence, retrieveAstrologyEvidenceByQuery } from './retrieval.js';
import { runAstrologyInterpretation, ASTROLOGY_SKILL_VERSION, ASTROLOGY_KNOWLEDGE_VERSION, ASTROLOGY_INTERPRETATION_VERSION } from './interpretation.js';
import { runAstrologyChat } from './chat.js';
import { calculateAstrologyFortuneChart, extractAstrologyFeatures } from '@fate-platform/method-core';
import { checkAstrologyConsistency } from './consistency.js';
import type { AstrologyChartData, AstrologyFeatureSet } from '@fate-platform/schemas';

function chartOf(reading: PlatformReadingRecord): AstrologyChartData {
  return (reading.chart as { chart: AstrologyChartData }).chart;
}

export function registerAstrologyRuntime(deps: { knowledgeBase?: KnowledgeBase } = {}): MethodRuntime {
  const kb = deps.knowledgeBase ?? createAstrologyKnowledgeBase();
  const runtime: MethodRuntime = {
    methodId: 'astrology',
    capabilities: { calculator: true, knowledge: true, interpretation: true, chat: true },
    async createChart(input) {
      const fc = calculateAstrologyFortuneChart(input);
      const features = extractAstrologyFeatures(fc.chart);
      return {
        chartId: newChartId('ast'),
        chart: fc,
        features: features as unknown as Record<string, unknown>,
        warnings: [...(fc.warnings ?? [])],
        verification: { engine: fc.chart.conventions.engineVersion, schema: fc.chart.conventions.schemaVersion, verificationStatuses: { pluto: 'IMPLEMENTED', retrograde: 'IMPLEMENTED' } },
        engineVersion: fc.chart.conventions.engineVersion,
        schemaVersion: fc.chart.conventions.schemaVersion,
        skillVersion: ASTROLOGY_SKILL_VERSION,
        knowledgeVersion: ASTROLOGY_KNOWLEDGE_VERSION,
        promptVersion: ASTROLOGY_INTERPRETATION_VERSION,
      };
    },
    async interpret({ reading, question, mode }) {
      const chart = chartOf(reading);
      const features = reading.features as unknown as AstrologyFeatureSet;
      const evidence = retrieveAstrologyEvidence(kb, chart, features);
      const out = await runAstrologyInterpretation({ chartId: reading.chartId, chart, features, question, mode: mode as 'concise' | 'detailed' | 'learning' }, { knowledgeBase: kb });
      const interp = out.interpretation;
      const consistencyOk = !checkAstrologyConsistency(chart, features, interp).some((i) => i.severity === 'error');
      return {
        interpretation: interp,
        evidenceRefs: interp.sources.map((x) => x.ruleId),
        featureIds: [interp.summary.featureIds ?? [], ...interp.identity.map((x) => x.featureIds ?? [])].flat(),
        consistencyResult: consistencyOk,
        model: interp.metadata.model,
        provider: interp.metadata.provider,
        skillVersion: interp.metadata.skillVersion,
        knowledgeVersion: interp.metadata.knowledgeVersion,
        promptVersion: ASTROLOGY_INTERPRETATION_VERSION,
        usage: out.usage,
      };
    },
    async chat({ reading, question }) {
      const chart = chartOf(reading);
      const features = reading.features as unknown as AstrologyFeatureSet;
      const sel = retrieveAstrologyEvidenceByQuery(kb, chart, features, { methodId: 'astrology', featureIds: [], query: question, limit: 6 });
      const out = await runAstrologyChat({
        chartId: reading.chartId,
        chart,
        features,
        question,
        conversation: reading.conversation.map((m) => ({ role: m.role, content: m.content })),
        selectedEvidence: sel.items,
      }, { knowledgeBase: kb });
      return { message: out.message, evidenceRefs: out.evidenceRefs, featureIds: sel.items.map((i) => i.featureRef), usage: out.usage };
    },
  };
  registerMethodRuntime(runtime);
  return runtime;
}