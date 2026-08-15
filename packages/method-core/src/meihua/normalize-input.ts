/**
 * meihua 输入校验与规范化(Stage 6-G,§12)
 * number 模式:numberA/numberB(正整数)+ 可选 movingLine(1-6)+ 可选 question;
 * time 模式:date/time/timezone + 可选 question;
 * 禁止自由文本框让 LLM 猜数字起卦(§12/§41)。
 */
import type { FieldError, ValidationResult } from '../adapter.js';
import type { MeihuaDivinationModeId } from '@fate-platform/schemas';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidGregorianDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export interface MeihuaNormalizedInput {
  modeId: MeihuaDivinationModeId;
  numberA?: number;
  numberB?: number;
  movingLine?: number;
  date?: string;
  time?: string;
  timezone?: string;
  question?: string;
}

export function validateMeihuaInput(input: unknown): ValidationResult {
  const errors: FieldError[] = [];
  const warnings: string[] = [];
  if (input === null || typeof input !== 'object') {
    return { ok: false, errors: [{ field: '$', code: 'invalid', message: '输入必须是对象' }], warnings };
  }
  const record = input as Record<string, unknown>;
  const modeId = record.modeId ?? record.mode;
  if (modeId !== 'number' && modeId !== 'time') {
    errors.push({ field: 'modeId', code: 'invalid_mode', message: '起卦方式应为 number 或 time' });
    return { ok: false, errors, warnings };
  }
  if (modeId === 'number') {
    const a = record.numberA;
    const b = record.numberB;
    if (typeof a !== 'number' || !Number.isInteger(a) || a <= 0 || a > 1_000_000) {
      errors.push({ field: 'numberA', code: 'invalid_number', message: 'numberA 应为 1-1000000 的整数' });
    }
    if (typeof b !== 'number' || !Number.isInteger(b) || b <= 0 || b > 1_000_000) {
      errors.push({ field: 'numberB', code: 'invalid_number', message: 'numberB 应为 1-1000000 的整数' });
    }
    if (record.movingLine !== undefined) {
      const ml = record.movingLine;
      if (typeof ml !== 'number' || !Number.isInteger(ml) || ml < 1 || ml > 6) {
        errors.push({ field: 'movingLine', code: 'invalid_moving_line', message: 'movingLine 应为 1-6 的整数' });
      }
    }
  } else {
    const dateRaw = record.date;
    const timeRaw = record.time;
    if (typeof dateRaw !== 'string' || !DATE_RE.test(dateRaw)) {
      errors.push({ field: 'date', code: 'invalid_date', message: '日期格式应为 YYYY-MM-DD' });
    } else {
      const m = DATE_RE.exec(dateRaw)!;
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      if (!isValidGregorianDate(y, mo, d)) {
        errors.push({ field: 'date', code: 'invalid_date', message: '非法日期: ' + dateRaw });
      } else if (y < 1900 || y > 2100) {
        errors.push({ field: 'date', code: 'out_of_range', message: '年份超出支持范围(1900-2100)' });
      }
    }
    if (typeof timeRaw !== 'string' || !TIME_RE.test(timeRaw)) {
      errors.push({ field: 'time', code: 'invalid_time', message: '时间格式应为 HH:mm' });
    }
    const tz = record.timezone;
    if (tz !== undefined && (typeof tz !== 'string' || tz.length === 0)) {
      errors.push({ field: 'timezone', code: 'invalid_timezone', message: '非法时区' });
    }
  }
  if (record.question !== undefined && typeof record.question !== 'string') {
    errors.push({ field: 'question', code: 'invalid', message: 'question 应为字符串' });
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function normalizeMeihuaInput(input: unknown): MeihuaNormalizedInput {
  const v = validateMeihuaInput(input);
  if (!v.ok) throw new Error('normalizeMeihuaInput: 应先 validateMeihuaInput 通过');
  const record = input as Record<string, unknown>;
  const modeId = (record.modeId ?? record.mode) as MeihuaDivinationModeId;
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim().slice(0, 200) : undefined;
  if (modeId === 'number') {
    return {
      modeId,
      numberA: Number(record.numberA),
      numberB: Number(record.numberB),
      movingLine: record.movingLine !== undefined ? Number(record.movingLine) : undefined,
      question,
    };
  }
  return {
    modeId,
    date: String(record.date),
    time: String(record.time),
    timezone: typeof record.timezone === 'string' && record.timezone ? record.timezone : 'Asia/Shanghai',
    question,
  };
}