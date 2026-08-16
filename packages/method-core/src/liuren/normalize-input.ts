/**
 * liuren 输入校验与规范化(Stage 6-E Input Contract;Stage 6-I 中文城市输入修订)
 * 时间驱动:date + time(+ 可选 city → timezone)(占时);question 可选。
 * - city(中文优先):南京/南京市/江苏南京/江苏省南京市/Nanjing 等,由
 *   Chinese Location Resolver 程序化解析(§WP-C,不使用 LLM);
 * - 未匹配城市 → location_not_found 字段错误,绝不静默回退上海(§14);
 * - 大六壬起课不需要出生信息(§30:UI 不得用出生表单硬套)。
 */
import type { FieldError, ValidationResult } from '../adapter.js';
import { resolveChineseLocation, type ResolvedChineseLocation } from '../location/chinese-cities.js';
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
  // city(Stage 6-I):可选;中文优先;支持英文兼容别名(§18)
  let location: ResolvedChineseLocation | null | undefined;
  const cityRaw = typeof record.city === 'string' && record.city.trim()
    ? record.city.trim()
    : (typeof record.location === 'string' && record.location.trim() ? record.location.trim() : undefined);
  if (record.city !== undefined || (typeof record.location === 'string')) {
    if (!cityRaw) {
      errors.push({ field: 'city', code: 'invalid_city', message: '城市应为非空文本' });
    } else {
      location = resolveChineseLocation(cityRaw);
      if (!location) {
        errors.push({ field: 'city', code: 'location_not_found', message: '未找到该城市,请检查名称(如:南京、北京、昆明)' });
      }
    }
  }
  // timezone:city 解析成功则 city 优先(§26:中国大陆城市统一 Asia/Shanghai);
  // 未提供 city 时保持原 timezone 校验(缺省默认 Asia/Shanghai + warning)
  let timezone = record.timezone;
  if (location) {
    if (typeof timezone === 'string' && timezone.length > 0 && timezone !== location.timezone) {
      warnings.push('已按城市「' + location.cityZh + '」解析时区 ' + location.timezone + ',忽略提供的 timezone。');
    }
    timezone = location.timezone;
  }
  if (typeof timezone !== 'string' || timezone.length === 0) {
    timezone = 'Asia/Shanghai';
    if (!location) warnings.push('未提供城市或时区,已使用中国标准时区(Asia/Shanghai)。');
  } else if (!location && !isValidTimezone(timezone)) {
    errors.push({ field: 'timezone', code: 'invalid_timezone', message: '非法 IANA 时区(可直接输入中文城市名,如:南京)' });
  }
  if (record.question !== undefined && typeof record.question !== 'string') errors.push({ field: 'question', code: 'invalid', message: 'question 应为字符串' });
  return { ok: errors.length === 0, errors, warnings };
}

export function normalizeLiurenInput(input: unknown): LiurenNormalizedInput {
  const v = validateLiurenInput(input);
  if (!v.ok) throw new Error('normalizeLiurenInput: 应先 validateLiurenInput 通过');
  const record = input as Record<string, unknown>;
  const cityRaw = typeof record.city === 'string' && record.city.trim()
    ? record.city.trim()
    : (typeof record.location === 'string' && record.location.trim() ? record.location.trim() : undefined);
  const location = cityRaw ? (resolveChineseLocation(cityRaw) ?? undefined) : undefined;
  const timezone = location
    ? location.timezone
    : (typeof record.timezone === 'string' && record.timezone.length > 0 ? record.timezone : 'Asia/Shanghai');
  const date = String(record.date ?? record.birthDate);
  const time = String(record.time ?? record.birthTime);
  const question = typeof record.question === 'string' && record.question.trim() ? record.question.trim() : undefined;
  return { date, time, timezone, location, question };
}
