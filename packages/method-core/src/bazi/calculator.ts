/**
 * bazi Calculator(Stage 3-A) — 真实确定性排盘
 * 外部库:lunar-javascript@1.7.7(MIT)。本文件只做 Adapter/映射,不解释命盘。
 *
 * 历法口径(源自库源码 + 运行时实证,见 STAGE3_A_REPORT.md §Calendar Convention):
 * - 年柱:以立春交节时刻换年(EightChar.getYearGan 使用 Exact 干支);
 * - 月柱:按节气(节)切月(12 节:立春/惊蛰/清明/立夏/芒种/小暑/立秋/白露/寒露/立冬/大雪/小寒);
 * - 日柱:以公历午夜(00:00)换日(子正换日);23:00–23:59 晚子时日柱不换日(lunar-javascript 默认 sect=2);
 * - 时柱:23:00–00:59 为子时;时干按五鼠遁,晚子时时干基于"次日日干"起算(库内部 dayGanIndexExact);
 * - 时区:输入钟表时间按本地组件直接参与计算(不转 UTC),IANA 时区仅用于校验与记录。
 */
import { Lunar } from 'lunar-javascript';
import type {
  BaziDayun,
  BaziDayunCycle,
  BaziChartData,
  EarthlyBranch,
  HeavenlyStem,
} from '@fate-platform/schemas';
import { asBranch, asStem, mapFourPillars, toBaziChartData, type PillarStrings } from './mapper.js';
import { goldenUnverifiedWarning, lateZiWarning } from './warnings.js';
import {
  BAZI_ENGINE_VERSION,
  BAZI_LIBRARY_NAME,
  BAZI_LIBRARY_VERSION,
  type BaziCalculationResult,
  type BaziNormalizedInput,
} from './types.js';

function parseDate(s: string): { year: number; month: number; day: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function parseTime(s: string): { hour: number; minute: number } {
  const [h, min] = s.split(':').map(Number);
  return { hour: h, minute: min };
}

/** 判断是否晚子时(23:00–23:59) */
function isLateZi(hour: number): boolean {
  return hour === 23;
}

/**
 * 大运计算(Stage 3-B;ADR-010 口径;lunar-javascript Yun/DaYun API,不重写算法)
 * - 方向:阳年(年干阳)男 / 阴年女 → 顺排;阴年男 / 阳年女 → 逆排(库 isForward);
 * - 起运:出生到下一节(顺)/上一节(逆)的距离折算,3 天 = 1 年、1 天 = 4 月、1 时辰 = 10 天(库算法);
 * - 大运干支:从月柱顺/逆推演,每步十年;DaYun[0](起运前,无干支)不进入 cycles。
 */
export function computeDayun(
  ec: import('lunar-javascript').EightChar,
  gender: 'male' | 'female',
): BaziDayun | undefined {
  const yun = ec.getYun(gender === 'male' ? 1 : 2);
  const cycles: BaziDayunCycle[] = [];
  for (const d of yun.getDaYun()) {
    const gz = d.getGanZhi();
    if (!gz || gz.length !== 2) continue;
    cycles.push({
      stem: asStem(gz[0]),
      branch: asBranch(gz[1]),
      startAge: d.getStartAge(),
      endAge: d.getEndAge(),
      startYear: d.getStartYear(),
      endYear: d.getEndYear(),
    });
  }
  if (cycles.length === 0) return undefined;
  return {
    direction: yun.isForward() ? 'forward' : 'backward',
    startAge: cycles[0].startAge,
    startDate: yun.getStartSolar().toYmd(),
    cycles,
  };
}

export function calculateBaziChart(n: BaziNormalizedInput): BaziCalculationResult {
  const { year, month, day } = parseDate(n.birthDate);
  const { hour, minute } = parseTime(n.birthTime);

  // 以本地组件构造 Date(与服务器时区无关):lunar-javascript 读取 Date 的本地组件,
  // 即用户输入的钟表时间;不做 UTC 转换(Stage 3-A 无真太阳时)。
  const date = new Date(year, month - 1, day, hour, minute);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`bazi calculator: 无法构造日期 ${n.birthDate} ${n.birthTime}`);
  }

  const lunar = Lunar.fromDate(date);
  const ec = lunar.getEightChar();

  const p: PillarStrings = {
    yearStem: ec.getYearGan(),
    yearBranch: ec.getYearZhi(),
    monthStem: ec.getMonthGan(),
    monthBranch: ec.getMonthZhi(),
    dayStem: ec.getDayGan(),
    dayBranch: ec.getDayZhi(),
    timeStem: ec.getTimeGan(),
    timeBranch: ec.getTimeZhi(),
  };

  const fourPillars = mapFourPillars(p);
  const dayStem = fourPillars.day.stem as HeavenlyStem;
  const chart: BaziChartData = toBaziChartData(fourPillars, dayStem);

  const warnings: string[] = [goldenUnverifiedWarning()];
  if (isLateZi(hour)) {
    warnings.push(lateZiWarning());
  }

  // 大运(Stage 3-B):需性别;缺失/other → 省略 + warning(不伪造)
  if (n.gender === 'male' || n.gender === 'female') {
    chart.dayun = computeDayun(ec, n.gender);
  } else {
    warnings.push(
      '未提供性别(gender 缺失或为 other),大运暂不计算;提供男/女性别后可获得大运。',
    );
  }

  const calendar = {
    engineVersion: BAZI_ENGINE_VERSION,
    library: BAZI_LIBRARY_NAME,
    libraryVersion: BAZI_LIBRARY_VERSION,
    solarDate: n.birthDate,
    solarTime: n.birthTime,
    timezone: n.timezone,
    lunarDate: `${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}日`,
    jieqi: {
      previous: lunar.getPrevJieQi()?.getName() ?? undefined,
      next: lunar.getNextJieQi()?.getName() ?? undefined,
    },
    dayStartRule: 'zizheng' as const,
    yearBoundary: 'lichun' as const,
    monthRule: 'jieqi' as const,
  };

  return {
    chart,
    calendar,
    warnings,
    provenance: [
      {
        kind: 'algorithm',
        id: BAZI_LIBRARY_NAME,
        version: BAZI_LIBRARY_VERSION,
        description: '四柱干支/节气/农历由 lunar-javascript EightChar 计算',
      },
      {
        kind: 'rule',
        id: 'bazi-pillar-convention',
        version: '1',
        description: '年=立春;月=节气(节);日=子正换日(晚子时不换日);时=五鼠遁(23:00–00:59 子时)',
      },
      {
        kind: 'rule',
        id: 'bazi-five-elements',
        version: '1',
        description: '五行分布 = 四柱 8 字(天干×4 + 地支本气×4)计数',
      },
      {
        kind: 'rule',
        id: 'bazi-ten-gods',
        version: '1',
        description: '十神 = 四柱天干对日主的五行生克+阴阳映射(日干对自身 = 比肩)',
      },
      {
        kind: 'rule',
        id: 'bazi-dayun',
        version: '1',
        description: '大运 = lunar-javascript Yun(ADR-010):阳男阴女顺/阴男阳女逆;起运按节气距离折算(3天=1年);每步十年',
      },
    ],
  };
}

export type { EarthlyBranch };