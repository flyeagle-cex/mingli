/**
 * Liuren Feature Extractor(Stage 6-E,WP-C,§12)
 * 把 Calculator 纯事实 → 确定性 Feature Layer(非 LLM)。
 * same chart → same features;只读 chart;绝不修改。
 * Feature 层禁止人生结论(§12:成功/喜欢/灾祸/发财 禁止)。
 */
import type { LiurenChartData, LiurenFeatureSet, LiurenBranch, LiurenElementRelation, LessonType } from '@fate-platform/schemas';
import { BRANCH_ELEMENT } from './constants.js';
import { relationOfFiveElements } from '../five-elements.js';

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
    'liuren.transmission_relations',
    'liuren.lesson_relations',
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
    // Stage 6-J,§29:三传相邻支关系(午→辰:午火生辰土 = GENERATES;辰→寅:寅木克辰土 = CONTROLLED_BY)
    transmissionRelations: (() => {
      const t = chart.transmissions;
      const seq: LiurenBranch[] = [t.initial, t.middle, t.final];
      const out: LiurenFeatureSet['transmissionRelations'] = [];
      for (let i = 0; i < seq.length - 1; i++) {
        const from = seq[i];
        const to = seq[i + 1];
        const fromElement = BRANCH_ELEMENT[from];
        const toElement = BRANCH_ELEMENT[to];
        out.push({
          from,
          to,
          fromElement,
          toElement,
          relation: relationOfFiveElements(fromElement, toElement) as LiurenElementRelation,
        });
      }
      return out;
    })(),
    // Stage 6-J,§30:四课上下神关系
    lessonRelations: chart.fourLessons.map((l) => {
      const upperElement = BRANCH_ELEMENT[l.upperBranch];
      const lowerElement = BRANCH_ELEMENT[l.lowerBranch];
      const relation = relationOfFiveElements(upperElement, lowerElement) as LiurenElementRelation;
      let direction: LiurenFeatureSet['lessonRelations'][number]['direction'];
      if (relation === 'GENERATES') direction = 'upper_generates_lower';
      else if (relation === 'GENERATED_BY') direction = 'lower_generates_upper';
      else if (relation === 'CONTROLS') direction = 'upper_controls_lower';
      else if (relation === 'CONTROLLED_BY') direction = 'lower_controls_upper';
      else if (relation === 'SAME') direction = 'same';
      else direction = 'none';
      return { order: l.order, upperBranch: l.upperBranch, lowerBranch: l.lowerBranch, upperElement, lowerElement, relation, direction };
    }),
    featureIds: [],
  };
  f.featureIds = liurenFeatureIds(f);
  return f;
}
