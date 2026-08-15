/**
 * Astrology Method Adapter(Stage 6-A,§53)— 正式接入 Method Adapter / Registry
 * 第二个真实 Method;与 Bazi 同构(validate → normalize → calculate → evidence → context)。
 */
import type { MethodAdapter, ChartResult, EvidenceBundle, MethodContext, ValidationResult, NormalizedInput } from '../adapter.js';
import { validateAstrologyInput, normalizeAstrologyInput } from './normalize-input.js';
import { registerAdapter } from '../router.js';
import { calculateAstrologyChart } from './calculator.js';
import { buildAstrologyEvidence, buildAstrologyProvenance } from './evidence.js';

export const astrologyAdapter: MethodAdapter = {
  methodId: 'astrology',

  validateInput(input: unknown): ValidationResult {
    return validateAstrologyInput(input);
  },

  normalizeInput(input: unknown): NormalizedInput {
    return normalizeAstrologyInput(input) as unknown as NormalizedInput;
  },

  async calculateChart(input: NormalizedInput): Promise<ChartResult> {
    const n = input as unknown as ReturnType<typeof normalizeAstrologyInput>;
    const chart = calculateAstrologyChart(n);
    return {
      method: 'astrology',
      chart,
      derived: { utcInstant: chart.utcInstant, julianDay: chart.julianDay, localSiderealTime: chart.localSiderealTime },
      warnings: [],
      provenance: buildAstrologyProvenance(),
    };
  },

  async buildEvidence(chart: ChartResult): Promise<EvidenceBundle> {
    return buildAstrologyEvidence(chart.chart as Parameters<typeof buildAstrologyEvidence>[0]);
  },

  async buildContext(chart: ChartResult, evidence: EvidenceBundle): Promise<MethodContext> {
    const c = chart.chart as Parameters<typeof buildAstrologyEvidence>[0];
    return {
      method: 'astrology',
      chartSummary: 'Natal chart: ASC ' + c.angles.ascendant.sign + ' / MC ' + c.angles.midheaven.sign + ' / Sun ' + (c.planets.find((p) => p.body === 'sun')?.sign ?? '?'),
      evidence,
    };
  },
};

/** 注册到 Method Router(import 即注册,与 bazi 同构) */
export function registerAstrologyAdapter(): void {
  registerAdapter(astrologyAdapter);
}