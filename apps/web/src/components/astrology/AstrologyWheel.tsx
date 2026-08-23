'use client';

import type { AstrologyChartData, ZodiacSign } from '@fate-platform/schemas';

const SIGN_NAMES: Record<ZodiacSign, string> = {
  aries: '白羊', taurus: '金牛', gemini: '双子', cancer: '巨蟹',
  leo: '狮子', virgo: '处女', libra: '天秤', scorpio: '天蝎',
  sagittarius: '射手', capricorn: '摩羯', aquarius: '水瓶', pisces: '双鱼',
};
const BODY_LABELS: Record<string, string> = {
  sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂',
  jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '♇',
};

/**
 * AstrologyWheel — SVG Natal Wheel(Stage 6-C,WP-G)
 * Visualization ONLY:不计算任何 longitude/ASC/MC/cusps;所有角度来自已验证 Chart JSON。
 */
export function AstrologyWheel({ chart }: { chart: AstrologyChartData }) {
  const CX = 200, CY = 200, R_OUTER = 180, R_INNER = 150, R_PLANET = 120;

  /** longitude(deg)→ 极坐标(SVG y 向下)。rad=(270-lon):0° → 上,90° → 左,180° → 下,270° → 右;
   * 与验证器 verify-astrology-wheel 使用同一公式(纯可视化,角度均来自 Chart JSON)。 */
  function lonToXY(lon: number, r: number) {
    const rad = ((270 - lon) * Math.PI) / 180;
    return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
  }

  /** sign index 0..11 → 扇形 */
  function signSector(signIdx: number) {
    const startLon = signIdx * 30;
    const endLon = startLon + 30;
    const p1 = lonToXY(startLon, R_OUTER);
    const p2 = lonToXY(endLon, R_OUTER);
    const p3 = lonToXY(endLon, R_INNER);
    const p4 = lonToXY(startLon, R_INNER);
    const large = 30 > 180 ? 1 : 0;
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${R_OUTER} ${R_OUTER} 0 ${large} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)} A ${R_INNER} ${R_INNER} 0 ${large} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)} Z`;
  }

  /** 行星 marker */
  const planets = chart.planets.map((p) => {
    const pos = lonToXY(p.absoluteLongitude, R_PLANET);
    return { body: p.body, x: pos.x, y: pos.y, retro: p.retrograde };
  });

  /** cusp marker(house 1..12) */
  const cusps = chart.houses.map((h) => ({ n: h.houseNumber, pos: lonToXY(h.absoluteLongitude, R_INNER) }));
  const asc = lonToXY(chart.angles.ascendant.absoluteLongitude, R_INNER);
  const mc = lonToXY(chart.angles.midheaven.absoluteLongitude, R_INNER);

  const signOrder: ZodiacSign[] = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

  return (
    <svg viewBox="0 0 400 400" className="w-full max-w-md" role="img" aria-label="Natal Chart Wheel">
      {/* 12 sign sectors */}
      {signOrder.map((sign, i) => {
        const mid = lonToXY(i * 30 + 15, (R_OUTER + R_INNER) / 2);
        return (<g key={sign}><path d={signSector(i)} fill="var(--color-midnight)" fillOpacity={i % 2 === 0 ? 0.06 : 0.02} stroke="var(--color-muted-gold)" strokeWidth="0.5" /><text x={mid.x} y={mid.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fill="var(--color-muted-gold)">{SIGN_NAMES[sign]}</text></g>);
      })}
      {/* house cusp lines + numbers */}
      {cusps.map((c) => {
        const outer = lonToXY(chart.houses.find((h) => h.houseNumber === c.n)!.absoluteLongitude, R_OUTER);
        return (<g key={c.n}><line x1={outer.x} y1={outer.y} x2={c.pos.x} y2={c.pos.y} stroke="var(--color-muted-gold)" strokeWidth="0.5" /><text x={(outer.x + c.pos.x) / 2 + 8} y={(outer.y + c.pos.y) / 2} fontSize="9" fill="var(--color-muted-gold)">{c.n}</text></g>);
      })}
      {/* ASC / MC markers(随主题 variant 取 seal/midnight,§16) */}
      <text x={asc.x} y={asc.y - 10} textAnchor="middle" fontSize="11" fontWeight="bold" fill="var(--color-seal)">ASC</text>
      <text x={mc.x} y={mc.y - 10} textAnchor="middle" fontSize="11" fontWeight="bold" fill="var(--color-midnight)">MC</text>
      {/* planets */}
      {planets.map((p) => (<g key={p.body}><circle cx={p.x} cy={p.y} r={7} fill="var(--color-surface-raised)" stroke="var(--color-star-silver)" strokeWidth="1" /><text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize="10" fill="var(--color-text-primary)">{BODY_LABELS[p.body] ?? p.body[0]}{p.retro ? 'R' : ''}</text></g>))}
    </svg>
  );
}