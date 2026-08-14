/**
 * Method Adapter 接口(Stage 0 冻结)
 * 任何新方法只要实现本接口即可接入平台。
 * 见 METHOD_ADAPTER_SPEC.md。
 */

import type { MethodId } from '@fate-platform/schemas';
import { ValidationError } from './errors.js';

export { ValidationError };

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: FieldError[];
  warnings: string[];
}

export interface NormalizedInput {
  [key: string]: unknown;
}

export interface ProvenanceEntry {
  kind: 'algorithm' | 'rule' | 'data-source';
  id: string;
  version?: string;
  description?: string;
}

export interface ChartResult {
  method: MethodId;
  chart: unknown;
  derived: Record<string, unknown>;
  warnings: string[];
  provenance: ProvenanceEntry[];
}

export interface EvidenceEntry {
  knowledgeId: string;
  rule: string;
  source: string;
  sourceType: string;
  confidence: 'high' | 'medium' | 'low';
  relevance: number;
}

export interface EvidenceBundle {
  method: MethodId;
  entries: EvidenceEntry[];
}

export interface MethodContext {
  method: MethodId;
  chartSummary: string;
  evidence: EvidenceBundle;
  userQuestion?: string;
}

export interface MethodAdapter {
  methodId: MethodId;

  validateInput(input: unknown): ValidationResult;

  normalizeInput(input: unknown): NormalizedInput;

  calculateChart(input: NormalizedInput): Promise<ChartResult>;

  buildEvidence(chart: ChartResult): Promise<EvidenceBundle>;

  buildContext(
    chart: ChartResult,
    evidence: EvidenceBundle
  ): Promise<MethodContext>;
}

export interface EngineOutput<T = unknown> {
  method: MethodId;
  engineVersion: string;
  input: unknown;
  normalizedInput: NormalizedInput;
  chart: T;
  derived: Record<string, unknown>;
  warnings: string[];
  provenance: ProvenanceEntry[];
}

/** 统一封装:validate → normalize → calculate → EngineOutput */
export async function toEngineOutput<T>(
  adapter: MethodAdapter,
  input: unknown
): Promise<EngineOutput<T>> {
  const validation = adapter.validateInput(input);
  if (!validation.ok) {
    throw new ValidationError(validation.errors, validation.warnings);
  }
  const normalizedInput = adapter.normalizeInput(input);
  const result = await adapter.calculateChart(normalizedInput);
  return {
    method: adapter.methodId,
    engineVersion: '0.1.0',
    input,
    normalizedInput,
    chart: result.chart as T,
    derived: result.derived,
    warnings: [...validation.warnings, ...result.warnings],
    provenance: result.provenance,
  };
}
