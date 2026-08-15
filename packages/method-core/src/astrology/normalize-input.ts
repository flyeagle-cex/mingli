/**
 * Astrology Input 校验与归一化(Stage 6-A)
 * - 拒绝非法 date/time/timezone/坐标(§56);
 * - DST:IANA 时区经 Intl 归一化;歧义/不存在时间显式拒绝(§30-31);
 * - 只依赖 lat/lon/timezone,不猜城市坐标(§26-27)。
 */
import type { ValidationResult, NormalizedInput, FieldError } from '../adapter.js';
import type { AstrologyNormalizedInput } from './types.js';

/** 校验 IANA 时区(Intl 支持即合法) */
export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format();
    return true;
  } catch {
    return false;
  }
}

function pad2(n: number): string { return String(n).padStart(2, '0'); }

/**
 * 本地 datetime + IANA tz → UTC instant(§29)。
 * 用 Intl 的 timeZone 反推 UTC 偏移(含 DST 正确性,§29/§68)。
 * 歧义(DST fall-back):reject(§30)。不存在(DST spring-forward):reject(§31)。
 */
export function localToUtc(birthDate: string, birthTime: string, tz: string): { utc: string; warnings: string[]; error?: string } {
  const warnings: string[] = [];
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  const t = /^(\d{2}):(\d{2})$/.exec(birthTime);
  if (!m || !t) return { utc: '', warnings, error: 'invalid date/time format' };
  const year = +m[1], month = +m[2], day = +m[3], hour = +t[1], minute = +t[2];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return { utc: '', warnings, error: 'invalid date/time values' };
  const cal = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (isNaN(cal.getTime()) || cal.getFullYear() !== year || cal.getMonth() !== month - 1 || cal.getDate() !== day) {
    return { utc: '', warnings, error: 'invalid calendar date' };
  }
  const targetLocal = pad2(year) + '-' + pad2(month) + '-' + pad2(day) + 'T' + pad2(hour) + ':' + pad2(minute) + ':00';

  /** 给定 UTC ms → 该 tz 的本地挂钟(YYYY-MM-DDTHH:mm:ss) */
  const toLocal = (utcMs: number): string => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utcMs));
    const g = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return g('year') + '-' + g('month') + '-' + g('day') + 'T' + g('hour') + ':' + g('minute') + ':' + g('second');
  };

  // 步骤 1:用猜测 UTC(= 本地时刻原样)反推实际偏移
  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const guessLocal = toLocal(guessUtcMs);
  const offsetMs = Date.parse(guessLocal) - guessUtcMs;
  // 步骤 2:候选 UTC = 目标本地 - offset
  const candidateUtcMs = Date.parse(targetLocal) - offsetMs;

  // 步骤 3:往返验证候选;若失败,尝试 ±1h 偏移的候选(DST 边界)
  const candidates = [candidateUtcMs, candidateUtcMs - 3600_000, candidateUtcMs + 3600_000];
  const matches = candidates.filter((c) => toLocal(c) === targetLocal);
  if (matches.length === 0) {
    return { utc: '', warnings, error: 'DST_BOUNDARY: local time is nonexistent in ' + tz + ' (spring-forward)' };
  }
  if (matches.length > 1) {
    return { utc: '', warnings, error: 'DST_BOUNDARY: local time is ambiguous in ' + tz + ' (fall-back)' };
  }
  return { utc: new Date(matches[0]).toISOString(), warnings };
}

/** 校验输入(§56) */
export function validateAstrologyInput(input: unknown): ValidationResult {
  const errors: FieldError[] = [];
  const warnings: string[] = [];
  const r = (input ?? {}) as Record<string, unknown>;
  if (typeof r.birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.birthDate)) errors.push({ field: 'birthDate', code: 'INVALID_DATETIME', message: 'birthDate 应为 YYYY-MM-DD。' });
  if (typeof r.birthTime !== 'string' || !/^\d{2}:\d{2}$/.test(r.birthTime)) errors.push({ field: 'birthTime', code: 'INVALID_DATETIME', message: 'birthTime 应为 HH:mm。' });
  if (typeof r.timezone !== 'string' || !isValidTimezone(r.timezone)) errors.push({ field: 'timezone', code: 'INVALID_TIMEZONE', message: '非法 IANA 时区。' });
  const lat = typeof r.latitude === 'number' ? r.latitude : NaN;
  const lon = typeof r.longitude === 'number' ? r.longitude : NaN;
  if (!isFinite(lat) || lat < -90 || lat > 90) errors.push({ field: 'latitude', code: 'INVALID_COORDINATES', message: 'latitude 应在 [-90, 90]。' });
  if (!isFinite(lon) || lon < -180 || lon > 180) errors.push({ field: 'longitude', code: 'INVALID_COORDINATES', message: 'longitude 应在 [-180, 180]。' });
  return { ok: errors.length === 0, errors, warnings };
}

/** 归一化(校验后调用;含 UTC 转换) */
export function normalizeAstrologyInput(input: unknown): AstrologyNormalizedInput {
  const r = (input ?? {}) as Record<string, unknown>;
  const houseSystem = r.houseSystem === undefined ? 'placidus' : (r.houseSystem as 'placidus');
  const conv = localToUtc(String(r.birthDate), String(r.birthTime), String(r.timezone));
  if (conv.error) throw new Error(conv.error);
  return {
    birthDate: String(r.birthDate),
    birthTime: String(r.birthTime),
    timezone: String(r.timezone),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    birthPlaceLabel: typeof r.birthPlaceLabel === 'string' ? r.birthPlaceLabel : undefined,
    houseSystem,
    utcInstant: conv.utc,
  };
}
