/**
 * Runtime 校验(§115:不能只依赖 as BaziInterpretation;零依赖 type guards)
 */
import type { BaziInterpretation, InterpretationSection } from './types.js';

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function isSection(v: unknown): v is InterpretationSection {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    isNonEmptyString(s.key) &&
    isNonEmptyString(s.title) &&
    isNonEmptyString(s.content) &&
    isStringArray(s.chartRefs) &&
    isStringArray(s.knowledgeRefs)
  );
}

/** 校验 BaziInterpretation;返回 { ok, errors[] } */
export function validateInterpretation(v: unknown): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (typeof v !== 'object' || v === null) return { ok: false, errors: ['非对象'] };
  const o = v as Record<string, unknown>;

  if (o.method !== 'bazi') errors.push('method 必须为 bazi');
  if (!['simple', 'detailed', 'learning'].includes(o.mode as string)) errors.push('mode 非法');
  if (!isSection(o.summary)) errors.push('summary 非法');
  if (!isSection(o.suggestions)) errors.push('suggestions 非法');
  for (const k of ['selfUnderstanding', 'learningAndGrowth', 'relationships', 'currentCycle'] as const) {
    if (o[k] !== undefined && !isSection(o[k])) errors.push(k + ' 非法');
  }
  if (!isStringArray(o.limitations)) errors.push('limitations 非法');
  if (!isStringArray(o.warnings)) errors.push('warnings 非法');
  if (typeof o.version !== 'string') errors.push('version 缺失');
  return { ok: errors.length === 0, errors };
}

/** 安全解析 LLM JSON(容忍 markdown code fence 包裹) */
export function parseModelJson(text: string): unknown {
  const t = text.trim();
  const fence = /^```(?:json)?\s*\n([\s\S]*?)\n```$/.exec(t);
  const target = fence ? fence[1].trim() : t;
  try {
    return JSON.parse(target);
  } catch {
    return null;
  }
}
