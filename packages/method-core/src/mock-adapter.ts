/**
 * Mock Adapter(测试/原型用,Stage 0)
 * 证明 Method Adapter 接口可用,不代表真实排盘。
 * 真实实现见 methods/*。
 */

import type {
  ChartResult,
  EvidenceBundle,
  MethodAdapter,
  MethodContext,
  NormalizedInput,
  ValidationResult,
} from './adapter.js';

export interface MockChart {
  mock: true;
  receivedInput: NormalizedInput;
}

export class MockAdapter implements MethodAdapter {
  methodId = 'bazi' as const;

  validateInput(input: unknown): ValidationResult {
    const record = input as Record<string, unknown>;
    const errors = [];
    if (!record || typeof record !== 'object') {
      errors.push({ field: '$', code: 'invalid', message: 'input must be an object' });
    } else {
      if (!record.date) errors.push({ field: 'date', code: 'required', message: 'date is required' });
      if (!record.time) errors.push({ field: 'time', code: 'required', message: 'time is required' });
    }
    return { ok: errors.length === 0, errors, warnings: [] };
  }

  normalizeInput(input: unknown): NormalizedInput {
    return input as NormalizedInput;
  }

  async calculateChart(input: NormalizedInput): Promise<ChartResult> {
    return {
      method: 'bazi',
      chart: { mock: true, receivedInput: input } satisfies MockChart,
      derived: {},
      warnings: ['mock adapter: not a real calculation'],
      provenance: [{ kind: 'algorithm', id: 'mock', version: '0.1.0' }],
    };
  }

  async buildEvidence(_chart: ChartResult): Promise<EvidenceBundle> {
    return {
      method: 'bazi',
      entries: [
        {
          knowledgeId: 'mock-rule-001',
          rule: 'mock rule',
          source: 'mock source',
          sourceType: 'test',
          confidence: 'low',
          relevance: 0,
        },
      ],
    };
  }

  async buildContext(chart: ChartResult, evidence: EvidenceBundle): Promise<MethodContext> {
    return {
      method: 'bazi',
      chartSummary: JSON.stringify(chart.chart),
      evidence,
      userQuestion: undefined,
    };
  }
}
