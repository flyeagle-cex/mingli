/**
 * bazi Calculator 运行时 warning 工厂(可被 UI/调试日志消费,不丢失)
 */
export const WARNING_CODES = {
  LATE_ZI: 'bazi_late_zi_convention',
  GOLDEN_UNVERIFIED: 'bazi_golden_unverified',
  TIMEZONE_DEFAULT: 'bazi_timezone_default',
} as const;

/** 晚子时(23:00–23:59)口径提示:仅当输入落在该区间时加入 */
export function lateZiWarning(): string {
  return (
    '晚子时(23:00–23:59)采用 lunar-javascript 默认 sect=2 规则:' +
    '日柱不换日(子正换日),时柱天干按次日日干起五鼠遁。' +
    '该流派口径尚未在本项目冻结(待后续 ADR),结果仅供参考。'
  );
}

/** Golden Cases 验证状态提示(真实路径恒加;Stage 3-B:四柱 VERIFIED,大运待独立数值对拍) */
export function goldenUnverifiedWarning(): string {
  return '四柱经 56 例独立 Golden 对拍验证(VERIFIED);大运为结构验证,起运数值对拍待补。结果仅供文化探索参考。';
}

/** 时区回退提示 */
export function timezoneDefaultWarning(): string {
  return '未提供 timezone,已默认 Asia/Shanghai。';
}