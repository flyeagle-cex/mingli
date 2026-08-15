/**
 * liuren 输入校验与规范化(Stage 6-E Input Contract)
 * 时间驱动:date + time + timezone(占时);question 可选。
 * 大六壬起课不需要出生信息(§30:UI 不得用出生表单硬套)。
 */
import type { FieldError, ValidationResult } from '../adapter.js';
import type { LiurenNormalizedInput } from './calculator.js';

export const LIUREN_YEAR_MIN = 1900;
export const LIUREN_YEAR_MAX = 2100;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidGregorianDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimezone(tz: string): boolean {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(); return true; } catch { return false; }
}

export function validateLiurenInput(input: unknown): ValidationResult {
  const errors: FieldError[] = [];
  const warnings: string[] = [];
  if (input === null || typeof input !== 'object') {
    return { ok: false, errors: [{ field: '$', code: 'invalid', message: '输入必须是对象' }], warnings };
  }
  const record = input as Record<string, unknown>;
  const dateRaw = record.date ?? record.birthDate;
  const timeRaw = record.time ?? record.birthTime;
  if (typeof dateRaw !== 'string' || !DATE_RE.test(dateRaw)) {
    errors.push({ field: 'date', code: 'invalid_date', message: '日期格式应为 YYYY-MM-DD' });
  } else {
    const m = DATE_RE.exec(dateRaw)!;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (!isValidGregorianDate(y, mo, d)) errors.push({ field: 'date', code: 'invalid_date', message: '非法日期' + dateRaw });
    else if (y < LIUREN_YEAR_MIN || y > LIUREN_YEAR_MAX) errors.push({ field: 'date', code: 'out_of_range', message: '年份超出支持范围' });
  }
  if (typeof timeRaw !== 'string' || !TIME_RE.test(timeRaw)) {
    errors.push({ field: 'time', code: 'invalid_time', message: '时间格式应为 HH:mm' });
  }
  let timezone = record.timezone;
  if (typeof timezone !== 'string' || timezone.length === 0) { timezone = 'Asia/Shanghai'; warnings.push('未提供 timezone,已默认 Asia/Shanghai。'); }
  else if (!isValidTimezone(timezone)) errors.push({ field: 'timezone', code: 'invalid_timezone', message: '非法 IANA 时区' });
  if (record.question !== undefined && typeof record.question !== 'string') errors.push({ field: 'question', code: 'invalid', message: 'question 应为字符串' });
  return { ok: errors.length === 0, errors, warnings };
}

export function normalizeLiurenInput(input: unknown): LiurenNormalizedInput {
  const v = validateLiurenInput(input);
  if (!v.ok) throw new Error('normalizeLiurenInput: 应先 validateLiurenInput 通过');
  const record = input as Record<string, unknown>;
  const timezone = typeof record.timezone === 'string' && record.timezone.length > 0 ? record.timezone : 'Asia/Shanghai';
  const date = String(record.date ?? record.birthDate);
  const time = String(record.time ?? record.birthTime);
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim() : undefined;
  return { date, time, timezone, question };
}
