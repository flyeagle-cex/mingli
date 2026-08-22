/**
 * Tarot MethodRuntime(Stage 6-F,§29)— 适配公共 Method Runtime contract
 * - 复用共享 lifecycle/repository/observer/error/rate-limit/provider/timeout/retry;
 * - Truth = Controlled Draw State(immutable);LLM 不抽牌;
 * - 与 astrology/bazi/liuren 严格隔离(§21)。
 */
import type { MethodRuntime } from '../platform/method-registry.js';
import { registerMethodRuntime } from '../platform/method-registry.js';
import type { PlatformReadingRecord } from '../platform/repository.js';
import { newChartId } from '../platform/repository.js';
import type { KnowledgeBase } from '@fate-platform/knowledge-core';
import { createTarotKnowledgeBase, retrieveTarotEvidence, retrieveTarotEvidenceByQuery } from './retrieval.js';
import { runTarotInterpretation, TAROT_SKILL_VERSION, TAROT_KNOWLEDGE_VERSION, TAROT_INTERPRETATION_VERSION } from './interpretation.js';
import { runTarotChat } from './chat.js';
import { checkTarotConsistency } from './consistency.js';
import { calculateTarotFortuneChart, extractTarotFeatures } from '@fate-platform/method-core';
import type { TarotDrawState, TarotFeatureSet } from '@fate-platform/schemas';

function drawOf(reading: PlatformReadingRecord): TarotDrawState {
  return (reading.chart as { chart: TarotDrawState }).chart;
}

export function registerTarotRuntime(deps: { knowledgeBase?: KnowledgeBase } = {}): MethodRuntime {
  const kb = deps.knowledgeBase ?? createTarotKnowledgeBase();
  const runtime: MethodRuntime = {
    methodId: 'tarot',
    capabilities: { calculator: true, knowledge: true, interpretation: true, chat: true },
    async createChart(input) {
      const fc = calculateTarotFortuneChart(input);
      const features = extractTarotFeatures(fc.chart);
      return {
        chartId: newChartId('tarot'),
        chart: fc,
        features: features as unknown as Record<string, unknown>,
        warnings: [...(fc.warnings ?? [])],
        verification: {
          engine: 'tarot@0.1.0',
          schema: 'tarot-reading@0.1.0',
          verificationStatuses: { draw: 'VERIFIED', cards: 'VERIFIED', orientations: 'VERIFIED', positions: 'VERIFIED', spread: 'VERIFIED' },
        },
        engineVersion: 'tarot@0.1.0',
        schemaVersion: 'tarot-reading@0.1.0',
        skillVersion: TAROT_SKILL_VERSION,
        knowledgeVersion: TAROT_KNOWLEDGE_VERSION,
        promptVersion: TAROT_INTERPRETATION_VERSION,
      };
    },
    async interpret({ reading, question, mode }) {
      const draw = drawOf(reading);
      const features = reading.features as unknown as TarotFeatureSet;
      const evidence = retrieveTarotEvidence(kb, draw, features);
      const out = await runTarotInterpretation({ chartId: reading.chartId, draw, features, question, mode: mode as 'concise' | 'detailed' | 'learning' }, { knowledgeBase: kb });
      const interp = out.interpretation;
      const consistencyOk = !checkTarotConsistency(draw, features, interp).some((i) => i.severity === 'error');
      return {
        interpretation: interp,
        evidenceRefs: interp.sources.map((x) => x.ruleId),
        featureIds: [interp.summary.featureIds ?? [], ...interp.positions.map((x) => x.featureIds ?? [])].flat(),
        consistencyResult: consistencyOk,
        model: interp.metadata.model,
        provider: interp.metadata.provider,
        skillVersion: interp.metadata.skillVersion,
        knowledgeVersion: interp.metadata.knowledgeVersion,
        promptVersion: TAROT_INTERPRETATION_VERSION,
        usage: out.usage,
      };
    },
    async chat({ reading, question }) {
      const draw = drawOf(reading);
      const features = reading.features as unknown as TarotFeatureSet;
      const sel = retrieveTarotEvidenceByQuery(kb, draw, features, { methodId: 'tarot', featureIds: [], query: question, limit: 6 });
      const out = await runTarotChat({
        chartId: reading.chartId,
        draw,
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