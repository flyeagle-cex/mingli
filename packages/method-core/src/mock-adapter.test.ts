import { describe, expect, it } from 'vitest';
import { MockAdapter } from './mock-adapter.js';
import { toEngineOutput, ValidationError } from './adapter.js';
import { registerAdapter, getAdapter, listAdapters, hasAdapter } from './router.js';

describe('MockAdapter', () => {
  const adapter = new MockAdapter();

  it('rejects invalid input', () => {
    const result = adapter.validateInput({});
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0].field).toBe('date');
  });

  it('accepts valid input', () => {
    const result = adapter.validateInput({ date: '2004-03-02', time: '13:30' });
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('produces engine output via toEngineOutput', async () => {
    const output = await toEngineOutput(adapter, { date: '2004-03-02', time: '13:30' });
    expect(output.method).toBe('bazi');
    expect(output.warnings).toContain('mock adapter: not a real calculation');
    expect(output.provenance[0].kind).toBe('algorithm');
  });

  it('throws ValidationError on bad input through toEngineOutput', async () => {
    await expect(toEngineOutput(adapter, {})).rejects.toBeInstanceOf(ValidationError);
  });

  it('builds evidence and context', async () => {
    const chart = await adapter.calculateChart(adapter.normalizeInput({ date: 'x', time: 'y' }));
    const evidence = await adapter.buildEvidence(chart);
    expect(evidence.method).toBe('bazi');
    expect(evidence.entries).toHaveLength(1);
    const ctx = await adapter.buildContext(chart, evidence);
    expect(ctx.chartSummary).toContain('mock');
  });
});

describe('Method Router', () => {
  it('registers and resolves adapters', () => {
    registerAdapter(new MockAdapter());
    expect(hasAdapter('bazi')).toBe(true);
    expect(getAdapter('bazi').methodId).toBe('bazi');
    expect(listAdapters().length).toBeGreaterThanOrEqual(1);
  });
});
