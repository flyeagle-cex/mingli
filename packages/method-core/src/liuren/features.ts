/**
 * Liuren Feature Extractor(Stage 6-E,WP-C,§12)
 * 把 Calculator 纯事实 → 确定性 Feature Layer(非 LLM)。
 * same chart → same features;只读 chart;绝不修改。
 * Feature 层禁止人生结论(§12:成功/喜欢/灾祸/发财 禁止)。
 */
import type { LiurenChartData, LiurenFeatureSet, LiurenBranch, LessonType } from '@fate-platform/schemas';

/** 确定性 Feature 白名单(§13) */
export function liurenFeatureIds(f: LiurenFeatureSet): string[] {
  return [
    'liuren.four_lessons',
    'liuren.three_transmissions',
    'liuren.initial_transmission',
    'liuren.middle_transmission',
    'liuren.final_transmission',
    'liuren.fa_yong',
    'liuren.lesson_type',
    'liuren.month_general',
    'liuren.nobleman',
    'liuren.general_distribution',
    'liuren.zhan_shi',
    'liuren.day_ganzhi',
    'liuren.hour_ganzhi',
  ];
}

/** 提取 Feature(§12;确定性;不得修改 chart) */
export function extractLiurenFeatures(chart: LiurenChartData): LiurenFeatureSet {
  const f: LiurenFeatureSet = {
    dayGanzhi: chart.dayGanzhi,
    hourGanzhi: chart.hourGanzhi,
    monthGeneral: chart.monthGeneral,
    zhanShi: chart.zhanShi,
    period: chart.period,
    fourLessons: chart.fourLessons.map((l) => l.upperBranch),
    threeTransmissions: {
      initial: chart.transmissions.initial,
      middle: chart.transmissions.middle,
      final: chart.transmissions.final,
    },
    faYong: chart.transmissions.faYong,
    lessonType: chart.lessonType,
    nobleman: chart.nobleman.activeGui,
    generalDistribution: chart.generals.map((g) => ({ branch: g.branch, general: g.general })),
    featureIds: [],
  };
  f.featureIds = liurenFeatureIds(f);
  return f;
}
