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
  }

  export class Lunar {
    static fromDate(date: Date): Lunar;
    getEightChar(): EightChar;
    getYearInGanZhi(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getPrevJieQi(): SolarLike | null;
    getNextJieQi(): SolarLike | null;
  }

  export const LunarUtil: {
    SHI_SHEN: Record<string, string>;
    WU_XING_GAN: Record<string, string>;
    WU_XING_ZHI: Record<string, string>;
  };
}
