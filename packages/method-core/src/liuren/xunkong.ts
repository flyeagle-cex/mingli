/**
 * Liuren Xunkong(旬空)(Stage 6-K,§31;ADR-016)
 * 旬空 = 每旬十天干配十二地支,余下两支为空亡。
 * 算法(冻结):
 *   旬首支序 = (日支序 - 日干序 + 12) mod 12;
 *   空亡 = (旬首 + 10) mod 12 与 (旬首 + 11) mod 12。
 * 已知用例(regression):
 *   甲子旬(甲子日)空戌亥;甲寅旬(辛酉日)空子丑;甲午旬空辰巳。
 * 状态:IMPLEMENTED(标准旬空口径;ADR-016)。
 */
import type { HeavenlyStem, EarthlyBranch } from '@fate-platform/schemas';

const STEMS: readonly HeavenlyStem[] = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES: readonly EarthlyBranch[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export interface LiurenXunkong {
  xunStart: EarthlyBranch;
  voidBranches: [EarthlyBranch, EarthlyBranch];
}

/** 日干支 → 旬空(确定性) */
export function xunkongOfDay(dayStem: HeavenlyStem, dayBranch: EarthlyBranch): LiurenXunkong {
  const stemIdx = STEMS.indexOf(dayStem);
  const branchIdx = BRANCHES.indexOf(dayBranch);
  if (stemIdx < 0 || branchIdx < 0) throw new Error('xunkongOfDay: 非法干支 ' + dayStem + dayBranch);
  const xunStartIdx = (branchIdx - stemIdx + 12) % 12;
  return {
    xunStart: BRANCHES[xunStartIdx],
    voidBranches: [BRANCHES[(xunStartIdx + 10) % 12], BRANCHES[(xunStartIdx + 11) % 12]],
  };
}
