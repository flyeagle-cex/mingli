/**
 * bazi 输入校验与规范化(Stage 3-A Input Contract)
 * 严格解析:非法日期/时间绝不自动纠正;真太阳时 true 在本阶段明确拒绝(ADR-009)。
 */
import type { FieldError, ValidationResult } from '../adapter.js';
import type { BaziNormalizedInput } from './types.js';

/** 支持年份范围(与 TIME_ENGINE_SPEC 建议一致;超出拒绝,避免库边界外不确定结果) */
export const BAZI_YEAR_MIN = 1900;
export const BAZI_YEAR_MAX = 2100;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidGregorianDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format();
    return true;
  } catch {
    return false;
  }
}

export function validateBaziInput(input: unknown): ValidationResult {
  const errors: FieldError[] = [];
  const warnings: string[] = [];

  if (input === null || typeof input !== 'object') {
    return {
      ok: false,
      errors: [{ field: '$', code: 'invalid', message: '输入必须是对象' }],
      warnings,
    };
  }
  const record = input as Record<string, unknown>;

  // birthDate: YYYY-MM-DD + 真实日历日期
  const dateRaw = record.birthDate;
  if (typeof dateRaw !== 'string' || !DATE_RE.test(dateRaw)) {
    errors.push({ field: 'birthDate', code: 'invalid_date', message: '出生日期格式应为 YYYY-MM-DD' });
  } else {
    const m = DATE_RE.exec(dateRaw)!;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (!isValidGregorianDate(y, mo, d)) {
      errors.push({ field: 'birthDate', code: 'invalid_date', message: `非法日期:${dateRaw}(不得自动纠正)` });
    } else if (y < BAZI_YEAR_MIN || y > BAZI_YEAR_MAX) {
      errors.push({ field: 'birthDate', code: 'out_of_range', message: `出生年份超出支持范围(${BAZI_YEAR_MIN}–${BAZI_YEAR_MAX})` });
    }
  }

  // birthTime: HH:mm 严格
  const timeRaw = record.birthTime;
  if (typeof timeRaw !== 'string' || !TIME_RE.test(timeRaw)) {
    errors.push({ field: 'birthTime', code: 'invalid_time', message: '出生时间格式应为 HH:mm' });
  }

  // timezone: IANA(缺失 → 默认 Asia/Shanghai + warning)
  let timezone = record.timezone;
  if (typeof timezone !== 'string' || timezone.length === 0) {
    timezone = 'Asia/Shanghai';
    warnings.push('未提供 timezone,已默认 Asia/Shanghai。');
  } else if (!isValidTimezone(timezone)) {
    errors.push({ field: 'timezone', code: 'invalid_timezone', message: `非法 IANA 时区:"${timezone}"` });
  }

  // useTrueSolarTime: Stage 3-A 仅 false;true 明确拒绝(不静默忽略)
  const tst = record.useTrueSolarTime;
  if (tst === true) {
    errors.push({
      field: 'useTrueSolarTime',
      code: 'unsupported_true_solar_time',
      message: '真太阳时在 Stage 3-A 暂未实现,请保持关闭后重新提交。',
    });
  } else if (tst !== undefined && tst !== false && typeof tst !== 'boolean') {
    errors.push({ field: 'useTrueSolarTime', code: 'invalid', message: 'useTrueSolarTime 应为布尔值' });
  }

  // gender: 可选枚举
  const gender = record.gender;
  if (gender !== undefined && gender !== null && !['male', 'female', 'other'].includes(String(gender))) {
    errors.push({ field: 'gender', code: 'invalid', message: 'gender 应为 male/female/other' });
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function normalizeBaziInput(input: unknown): BaziNormalizedInput {
  const v = validateBaziInput(input);
  if (!v.ok) {
    throw new Error('normalizeBaziInput: 应先 validateBaziInput 通过'); // 防御;正常路径不会触发
  }
  const record = input as Record<string, unknown>;
  const timezone =
    typeof record.timezone === 'string' && record.timezone.length > 0
      ? record.timezone
      : 'Asia/Shanghai';
  const birthPlace =
    typeof record.birthPlace === 'string' && record.birthPlace.trim().length > 0
      ? record.birthPlace.trim()
      : undefined;
  return {
    birthDate: String(record.birthDate),
    birthTime: String(record.birthTime),
    birthPlace,
    gender:
      record.gender === 'male' || record.gender === 'female' || record.gender === 'other'
        ? record.gender
        : undefined,
    timezone,
    useTrueSolarTime: record.useTrueSolarTime === true,
  };
}
