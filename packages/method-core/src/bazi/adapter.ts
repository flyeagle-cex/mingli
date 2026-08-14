/**
 * BaziAdapter — 实现冻结的 MethodAdapter(ADR-009 §2.4)
 */
import type {
  ChartResult,
  EvidenceBundle,
  MethodAdapter,
  MethodContext,
  NormalizedInput,
  ValidationResult,
} from '../adapter.js';
import { calculateBaziChart } from './calculator.js';
import { buildBaziEvidence } from './evidence.js';
import { normalizeBaziInput, validateBaziInput } from './normalize-input.js';
import type { BaziNormalizedInput } from './types.js';
import type { BaziChartData } from '@fate-platform/schemas';

export class BaziAdapter implements MethodAdapter {
  methodId = 'bazi' as const;

  validateInput(input: unknown): ValidationResult {
    return validateBaziInput(input);
  }

  normalizeInput(input: unknown): NormalizedInput {
    return normalizeBaziInput(input) as unknown as NormalizedInput;
  }

  async calculateChart(input: NormalizedInput): Promise<ChartResult> {
    const n = input as unknown as BaziNormalizedInput;
    const result = calculateBaziChart(n);
    return {
      method: 'bazi',
      chart: result.chart as unknown as BaziChartData,
      derived: { calendar: result.calendar },
      warnings: result.warnings,
      provenance: result.provenance,
    };
  }

  async buildEvidence(chart: ChartResult): Promise<EvidenceBundle> {
    return buildBaziEvidence(chart);
  }

  async buildContext(chart: ChartResult, evidence: EvidenceBundle): Promise<MethodContext> {
    const c = chart.chart as unknown as BaziChartData;
    const pillars = [
      c.fourPillars.year,
      c.fourPillars.month,
      c.fourPillars.day,
      c.fourPillars.hour,
    ]
      .map((p) => `${p.stem}${p.branch}`)
      .join(' ');
    return {
      method: 'bazi',
      chartSummary: `四柱:${pillars}`,
      evidence,
      userQuestion: undefined,
    };
  }
}

export const baziAdapter = new BaziAdapter();
