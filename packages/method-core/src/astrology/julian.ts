/**
 * Julian Day 计算(Stage 6-A)
 * 统一由 normalized UTC instant → JD(§34;禁止 local time 直接传 engine)。
 */

/** UTC 时刻(ISO)→ 儒略日(UT) */
export function utcToJulianDay(utcInstant: string): number {
  const ms = Date.parse(utcInstant);
  if (isNaN(ms)) throw new Error('INVALID_UTC_INSTANT');
  return ms / 86400000 + 2440587.5;
}

/** JD → Julian 世纪数(T,相对 J2000.0) */
export function julianCenturies(jd: number): number {
  return (jd - 2451545.0) / 36525.0;
}

/** 平均黄赤交角(度;Meeus 公式;T = Julian 世纪) */
export function meanObliquity(jd: number): number {
  const T = julianCenturies(jd);
  let eps = 23.4392911 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T * T * T;
  return eps;
}

/** 本地恒星时(LST,小时 0..24;GAST 来自 astronomy-engine + 经度修正) */
export function localSiderealTime(gastHours: number, longitudeDeg: number): number {
  let lst = (gastHours + longitudeDeg / 15) % 24;
  if (lst < 0) lst += 24;
  return lst;
}
