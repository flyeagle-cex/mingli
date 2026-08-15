/**
 * lunar-javascript 最小类型声明(仅覆盖本项目使用面)
 * 官方无类型;此处按实际 API 声明,未覆盖部分保持 unknown。
 */
declare module 'lunar-javascript' {
  export interface SolarLike {
    getName(): string;
  }

  export interface EightChar {
    getYearGan(): string;
    getYearZhi(): string;
    getMonthGan(): string;
    getMonthZhi(): string;
    getDayGan(): string;
    getDayZhi(): string;
    getTimeGan(): string;
    getTimeZhi(): string;
    getYearShiShenGan(): string;
    getMonthShiShenGan(): string;
    getDayShiShenGan(): string;
    getTimeShiShenGan(): string;
    /** gender: 1=男 2=女(大运) */
    getYun(gender: 1 | 2): Yun;
  }

  export interface DaYun {
    getStartYear(): number;
    getEndYear(): number;
    getStartAge(): number;
    getEndAge(): number;
    getGanZhi(): string;
    getIndex(): number;
  }

  export interface Yun {
    isForward(): boolean;
    /** 起运延迟:出生后 X 年/月/日/时辰 */
    getStartYear(): number;
    getStartMonth(): number;
    getStartDay(): number;
    getStartHour(): number;
    getStartSolar(): { toYmd(): string };
    getDaYun(): DaYun[];
  }

  export interface JieQiTableEntry {
    toYmd(): string;
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getHour(): number;
    getMinute(): number;
    getSecond(): number;
  }

  export class Solar {
    static fromYmd(year: number, month: number, day: number): Solar;
    static fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar;
    getLunar(): Lunar;
    getDayInGanZhi(): string;
    getTimeZhi(): string;
  }

  export interface LunarJieQi {
    getName(): string;
    getSolar(): { toYmd(): string; toYmdHms(): string };
    getPrevJieQi(): LunarJieQi | null;
  }

  export class Lunar {
    static fromDate(date: Date): Lunar;
    static fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Lunar;
    getEightChar(): EightChar;
    getYearInGanZhi(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getDayInGanZhi(): string;
    getTimeZhi(): string;
    getMonth(): number;
    getDay(): number;
    getPrevJieQi(): LunarJieQi | null;
    getNextJieQi(): LunarJieQi | null;
    getJieQiTable(): Record<string, JieQiTableEntry>;
  }

  export const LunarUtil: {
    SHI_SHEN: Record<string, string>;
    WU_XING_GAN: Record<string, string>;
    WU_XING_ZHI: Record<string, string>;
  };
}