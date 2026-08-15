/**
 * Major Aspects(Stage 6-A,§18-19/§44-48)
 * - 5 major:conjunction 0 / sextile 60 / square 90 / trine 120 / opposition 180;
 * - Orb Policy 冻结(§19;数值经调研冻结于 ADR-013):
 *     conjunction 8° / opposition 8° / trine 8° / square 7° / sextile 6°
 *     (常见现代占星 '允许度' 中值,见 ADR-013 调研来源);
 * - 多重匹配:取最近 exact(§48);angular separation 正确处理 359/1 → 2(§46);
 * - pair 唯一(§45):bodyA < bodyB 字典序。
 */
import type { AspectType, AstroAspect, AstroBody } from '@fate-platform/schemas';
import { angularSeparation, norm360 } from './planets.js';

export const ASPECT_TYPES: AspectType[] = ['conjunction', 'sextile', 'square', 'trine', 'opposition'];

/** Orb Policy(§19/§36;冻结于 ADR-013) */
export const ASPECT_ORB_POLICY: Record<AspectType, number> = {
  conjunction: 8,
  opposition: 8,
  trine: 8,
  square: 7,
  sextile: 6,
};

const TARGET_ANGLE: Record<AspectType, number> = {
  conjunction: 0, sextile: 60, square: 90, trine: 120, opposition: 180,
};

/** 判定单对相位:返回命中类型(多匹配取最近)或 null(§47-48) */
export function aspectBetween(lonA: number, lonB: number): { type: AspectType; actualSeparation: number; orb: number } | null {
  const sep = angularSeparation(lonA, lonB);
  let best: { type: AspectType; orb: number } | null = null;
  for (const t of ASPECT_TYPES) {
    const target = TARGET_ANGLE[t];
    const orb = Math.abs(sep - target);
    if (orb <= ASPECT_ORB_POLICY[t]) {
      if (!best || orb < best.orb) best = { type: t, orb };
    }
  }
  return best ? { type: best.type, actualSeparation: sep, orb: best.orb } : null;
}

/** 全部 pair(§45:唯一顺序 bodyA < bodyB) */
export function allAspects(positions: Array<{ body: AstroBody; absoluteLongitude: number }>): AstroAspect[] {
  const out: AstroAspect[] = [];
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const a = positions[i];
      const b = positions[j];
      const hit = aspectBetween(a.absoluteLongitude, b.absoluteLongitude);
      if (!hit) continue;
      // 唯一排序:bodyA < bodyB(字典序)
      const [bodyA, bodyB] = a.body < b.body ? [a.body, b.body] : [b.body, a.body];
      out.push({
        bodyA, bodyB,
        type: hit.type,
        exactAngle: TARGET_ANGLE[hit.type],
        actualSeparation: hit.actualSeparation,
        orb: hit.orb,
      });
    }
  }
  // 排序:按 bodyA, bodyB 稳定(确定性,§90)
  out.sort((x, y) => (x.bodyA + x.bodyB) < (y.bodyA + y.bodyB) ? -1 : 1);
  return out;
}

export { norm360 };