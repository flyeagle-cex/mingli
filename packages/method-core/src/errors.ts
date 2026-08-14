/**
 * 统一错误类型(Stage 0 冻结)
 */

import type { FieldError } from './adapter.js';

export class ValidationError extends Error {
  readonly errors: FieldError[];
  readonly warnings: string[];
  constructor(errors: FieldError[], warnings: string[] = []) {
    super('Input validation failed');
    this.name = 'ValidationError';
    this.errors = errors;
    this.warnings = warnings;
  }
}

export class CalculationError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'CalculationError';
  }
}

export class UnsupportedMethodError extends Error {
  constructor(methodId: string) {
    super(`Unsupported method: ${methodId}`);
    this.name = 'UnsupportedMethodError';
  }
}

export class EvidenceRetrievalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EvidenceRetrievalError';
  }
}
