/**
 * Meihua MethodRuntime(Stage 6-G,§38)— 适配公共 Method Runtime contract
 * - 复用共享 lifecycle/repository/observer/error/rate-limit/provider/timeout/retry;
 * - Truth = Immutable Divination State;LLM 不起卦;
 * - 与 astrology/bazi/liuren/tarot 严格隔离(§30)。
 */
import type { MethodRuntime } from '../platform/method-registry.js';
import { registerMethodRuntime } from '../platform/method-registry.js';
import type { PlatformReadingRecord } from '../platform/repository.js';
import { newChartId } from '../platform/repository.js';
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import { createMeihuaKnowledgeBase, retrieveMeihuaEvidence, retrieveMeihuaEvidenceByQuery } from './retrieval.js';
import { runMeihuaInterpretation, MEIHUA_SKILL_VERSION, MEIHUA_KNOWLEDGE_VERSION, MEIHUA_INTERPRETATION_VERSION } from './interpretation.js';
import { runMeihuaChat } from './chat.js';
import { checkMeihuaConsistency } from './consistency.js';
import { calculateMeihuaFortuneChart, extractMeihuaFeatures } from '@fate-platform/method-core';
import type { MeihuaDivinationState, MeihuaFeatureSet } from '@fate-platform/schemas';

function stateOf(reading: PlatformReadingRecord): MeihuaDivinationState {
  return (reading.chart as { chart: MeihuaDivinationState }).chart;
}

export function registerMeihuaRuntime(deps: { knowledgeBase?: KnowledgeBase } = {}): MethodRuntime {
  const kb = deps.knowledgeBase ?? createMeihuaKnowledgeBase();
  const runtime: MethodRuntime = {
    methodId: 'meihua',
    capabilities: { calculator: true, knowledge: true, interpretation: true, chat: true },
    async createChart(input) {
      const fc = calculateMeihuaFortuneChart(input);
      const features = extractMeihuaFeatures(fc.chart);
      return {
        chartId: newChartId('meihua'),
        chart: fc,
        features: features as unknown as Record<string, unknown>,
        warnings: [...(fc.warnings ?? [])],
        verification: {
          engine: 'meihua@0.1.0',
          schema: 'meihua-reading@0.1.0',
          verificationStatuses: { upperTrigram: 'VERIFIED', lowerTrigram: 'VERIFIED', originalHexagram: 'VERIFIED', movingLine: 'VERIFIED', changedHexagram: 'VERIFIED', mutualHexagram: 'VERIFIED_DERIVED', bodyUse: 'IMPLEMENTED' },
        },
        engineVersion: 'meihua@0.1.0',
        schemaVersion: 'meihua-reading@0.1.0',
        skillVersion: MEIHUA_SKILL_VERSION,
        knowledgeVersion: MEIHUA_KNOWLEDGE_VERSION,
        promptVersion: MEIHUA_INTERPRETATION_VERSION,
      };
    },
    async interpret({ reading, question, mode, topic }) {
      const state = stateOf(reading);
      const features = reading.features as unknown as MeihuaFeatureSet;
      const evidence = retrieveMeihuaEvidence(kb, state, features);
      const out = await runMeihuaInterpretation({ chartId: reading.chartId, state, features, question, mode: mode as never, topic: topic as never }, { knowledgeBase: kb });
      const interp = out.interpretation;
      const consistencyOk = !checkMeihuaConsistency(state, features, interp).some((i) => i.severity === 'error');
      return {
        interpretation: interp,
        evidenceRefs: interp.sources.map((x) => x.ruleId),
        featureIds: [interp.summary.featureIds ?? [], interp.hexagramSection.featureIds ?? [], interp.changeSection.featureIds ?? []].flat(),
        consistencyResult: consistencyOk,
        model: interp.metadata.model,
        provider: interp.metadata.provider,
        skillVersion: interp.metadata.skillVersion,
        knowledgeVersion: interp.metadata.knowledgeVersion,
        promptVersion: MEIHUA_INTERPRETATION_VERSION,
        usage: out.usage,
      };
    },
    async chat({ reading, question, topic }) {
      const state = stateOf(reading);
      const features = reading.features as unknown as MeihuaFeatureSet;
      const sel = retrieveMeihuaEvidenceByQuery(kb, state, features, { methodId: 'meihua', featureIds: [], query: question, limit: 6 });
      const out = await runMeihuaChat({
        chartId: reading.chartId,
        state,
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