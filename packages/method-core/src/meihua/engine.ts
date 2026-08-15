/**
 * Meihua Divination Engine(Stage 6-G,§10)
 * - 确定性起卦:number / time 两种模式;LLM 不参与起卦;
 * - 规则冻结(§13/§14):mod 8 余 0 → 坤(8);mod 6 余 0 → 动爻 6;
 * - number:上卦 = numberA mod 8;下卦 = numberB mod 8;动爻 = (A+B) mod 6;可选 movingLine;
 * - time(农历):年支序(子1..亥12)+农历月+农历日 → 上卦;+时辰序 → 下卦;动爻同;
 * - 互卦:本卦第 2-4 爻为下、第 3-5 爻为上(确定性);
 * - 体用:动爻在下卦(1-3)→ 用=下、体=上;动爻在上卦(4-6)→ 用=上、体=下(IMPLEMENTED,主流口径)。
 */
import { randomUUID } from 'node:crypto';
import type { MeihuaDivinationState, MeihuaDivinationModeId, MeihuaTrigram } from '@fate-platform/schemas';
import { getTrigramByNumber } from './trigrams.js';
import { getHexagramByTrigrams } from './hexagrams.js';
import { MEIHUA_ENGINE_VERSION } from './trigrams.js';
import { Solar } from 'lunar-javascript';

/** mod 8:余数 0 → 8(坤)(§14) */
function mod8(n: number): number {
  const r = ((n % 8) + 8) % 8;
  return r === 0 ? 8 : r;
}

/** mod 6:余数 0 → 6(§14) */
function mod6(n: number): number {
  const r = ((n % 6) + 6) % 6;
  return r === 0 ? 6 : r;
}

const PATTERN_TO_ID: Array<[string, string]> = [
  ['111', 'qian'], ['110', 'dui'], ['101', 'li'], ['100', 'zhen'],
  ['011', 'xun'], ['010', 'kan'], ['001', 'gen'], ['000', 'kun'],
];

function patternToTrigramId(pattern: number[]): string {
  const p = pattern.join('');
  const found = PATTERN_TO_ID.find((x) => x[0] === p);
  if (!found) throw new Error('非法卦象 pattern: ' + p);
  return found[1];
}

/** 由上下卦 + 动爻组装 Divination State(§10/§18/§19/§20) */
function assemble(modeId: MeihuaDivinationModeId, upper: MeihuaTrigram, lower: MeihuaTrigram, movingLine: number): MeihuaDivinationState {
  if (!Number.isInteger(movingLine) || movingLine < 1 || movingLine > 6) {
    throw new Error('非法动爻: ' + movingLine + '(应为 1-6 的整数)');
  }
  const original = getHexagramByTrigrams(upper.trigramId, lower.trigramId);
  if (!original) throw new Error('本卦查找失败: ' + upper.trigramId + '/' + lower.trigramId);
  const changedPattern = [...original.linePattern];
  changedPattern[movingLine - 1] = changedPattern[movingLine - 1] === 1 ? 0 : 1;
  const changedLowerId = patternToTrigramId(changedPattern.slice(0, 3));
  const changedUpperId = patternToTrigramId(changedPattern.slice(3, 6));
  const changed = getHexagramByTrigrams(changedUpperId, changedLowerId);
  if (!changed) throw new Error('变卦查找失败');
  const mutualLower = patternToTrigramId([original.linePattern[1], original.linePattern[2], original.linePattern[3]]);
  const mutualUpper = patternToTrigramId([original.linePattern[2], original.linePattern[3], original.linePattern[4]]);
  const mutual = getHexagramByTrigrams(mutualUpper, mutualLower);
  if (!mutual) throw new Error('互卦查找失败');
  const movingInLower = movingLine <= 3;
  const useTrigram = movingInLower ? lower : upper;
  const bodyTrigram = movingInLower ? upper : lower;
  return {
    divinationId: 'div-' + randomUUID(),
    modeId,
    upperTrigram: upper,
    lowerTrigram: lower,
    originalHexagram: original,
    movingLine,
    changedHexagram: changed,
    mutualHexagram: mutual,
    bodyTrigram,
    useTrigram,
    engineVersion: MEIHUA_ENGINE_VERSION,
    timestamp: new Date().toISOString(),
  };
}

/** number 起卦(§12/§14) */
export function divineByNumber(numberA: number, numberB: number, movingLineInput?: number): MeihuaDivinationState {
  const upper = getTrigramByNumber(mod8(numberA));
  const lower = getTrigramByNumber(mod8(numberB));
  if (!upper || !lower) throw new Error('起卦失败');
  const movingLine = movingLineInput !== undefined ? movingLineInput : mod6(numberA + numberB);
  return assemble('number', upper, lower, movingLine);
}

/** time 起卦(§13;农历年支序+月+日+时辰序) */
export function divineByTime(date: string, time: string): MeihuaDivinationState {
  const parts = date.split('-').map(Number);
  const hh = Number(time.split(':')[0]);
  const solar = Solar.fromYmdHms(parts[0], parts[1], parts[2], hh, 0, 0);
  const lunar = solar.getLunar();
  const yearGz = lunar.getYearInGanZhi();
  const branch = yearGz.slice(-1);
  const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const yearNum = BRANCHES.indexOf(branch) + 1;
  const monthNum = lunar.getMonth();
  const dayNum = lunar.getDay();
  const shichen = BRANCHES.indexOf(lunar.getTimeZhi()) + 1;
  const sumUpper = yearNum + monthNum + dayNum;
  const sumLower = sumUpper + shichen;
  const upper = getTrigramByNumber(mod8(sumUpper));
  const lower = getTrigramByNumber(mod8(sumLower));
  if (!upper || !lower) throw new Error('时间起卦失败');
  return assemble('time', upper, lower, mod6(sumLower));
}

/** 入口(§10):按 mode 分发 */
export function divineMeihua(input: { modeId: MeihuaDivinationModeId; numberA?: number; numberB?: number; movingLine?: number; date?: string; time?: string }): MeihuaDivinationState {
  if (input.modeId === 'number') {
    if (typeof input.numberA !== 'number' || typeof input.numberB !== 'number') throw new Error('number 模式需要 numberA/numberB');
    return divineByNumber(input.numberA, input.numberB, input.movingLine);
  }
  if (input.modeId === 'time') {
    if (!input.date || !input.time) throw new Error('time 模式需要 date/time');
    return divineByTime(input.date, input.time);
  }
  throw new Error('未知起卦模式: ' + input.modeId);
}